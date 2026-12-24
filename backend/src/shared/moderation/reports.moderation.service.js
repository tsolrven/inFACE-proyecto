import { prisma } from '../../config/configDb.js';
import logger from '../../lib/logger.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/appError.js';
import {
  bloquearContenido,
  eliminarPorModeracion,
  entraEnCuarentena,
  obtenerEntradaRegistro,
  obtenerPropietarioContenido,
  obtenerVistasContenido,
} from '../content/contentRegistry.js';
import { AUTOR_PUBLICO_SELECT } from '../content/selects.js';
import { recortar } from '../content/extracto.js';
import {
  enviarNotificacion,
  notificarReportesCerrados,
} from './reports.notifications.js';
import {
  ESTADOS_REPORTE,
  ESTADOS_NOTIFICACION,
  CORREO_CON_PROBLEMA,
  MENSAJE_YA_RESUELTO,
  ORIGENES_ELIMINACION,
  RESPUESTAS_PREDETERMINADAS,
} from './reports.constants.js';
import { registrarAccionAdmin, TIPOS_ACCION_ADMIN } from './adminActions.js';
import { contextoDirecto } from './eliminacion.js';
import {
  fueEditadoTrasReportes,
  obtenerVersionesReportadas,
} from './reports.evidence.service.js';
import { formatearArchivo } from '../files/files.service.js';
import { UMBRAL_CUARENTENA } from './reportesOcultos.js';

const EXTRACTO_MAX = 280;

const extracto = (texto) => recortar(texto ?? '', EXTRACTO_MAX).texto;
// ────────────────────────────────────────────────────────────────────────────────────────
function resolverRespuesta(resultado, respuesta) {
  if (respuesta.tipo === 'personalizada') {
    return { texto: respuesta.texto, personalizada: true };
  }
  return { texto: RESPUESTAS_PREDETERMINADAS[resultado], personalizada: false };
}

function obtenerRespuestasPredeterminadas() {
  return { ...RESPUESTAS_PREDETERMINADAS };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cola de moderación agrupada por contenido: un contenido con 5 reportes
// aparece una sola vez. `pendientes` = reportes abiertos; `historial` = cerrados.
// Un contenido con reportes abiertos y cerrados aparece en ambas vistas, y los
// conteos de cada una solo cuentan los reportes de esa vista.
async function listarReportesAgrupados({
  vista,
  tipo,
  soloCuarentena = false,
  sinDecision = false,
  pagina,
  limite,
}) {
  const esHistorial = vista === 'historial';
  const campoOrden = esHistorial ? 'revisado_en' : 'creado_en';
  const por = ['tipo_contenido', 'contenido_id'];
  // `sinDecision` (vista historial): solo los que se cerraron porque el autor
  // borró el contenido o porque cayeron con su publicación. Nadie decidió nada:
  // es la pestaña «Cierres sin decisión» del Historial.
  const where = {
    ...(tipo && { tipo_contenido: tipo }),
    estado: esHistorial
      ? { not: ESTADOS_REPORTE.PENDIENTE }
      : ESTADOS_REPORTE.PENDIENTE,
    ...(esHistorial &&
      sinDecision && {
        estado: ESTADOS_REPORTE.CONTENIDO_ELIMINADO,
        eliminado_por: {
          in: [ORIGENES_ELIMINACION.AUTOR, ORIGENES_ELIMINACION.ARRASTRE],
        },
      }),
  };

  // una persona tiene a lo más un reporte por contenido, en cualquier estado
  // (crearReporte lo impide): contar filas es contar personas
  const filtroCuarentena =
    soloCuarentena && !esHistorial
      ? { having: { reportado_por: { _count: { gte: UMBRAL_CUARENTENA } } } }
      : {};

  let todosLosGrupos = await prisma.reporte.groupBy({
    by: por,
    where,
    ...filtroCuarentena,
    _max: { [campoOrden]: true },
    orderBy: [{ _max: { [campoOrden]: 'desc' } }, { contenido_id: 'asc' }],
  });

  // Lo que no entra en cuarentena (anuncios) sigue visible aunque lo reporten
  // varias personas: es prioritario y va primero, desde el primer reporte.
  // Dentro de cada parte se mantiene el orden por fecha. Se ordena antes de
  // paginar, para que quede en la primera página.
  if (!esHistorial) {
    const conCuarentena = todosLosGrupos.filter((g) =>
      entraEnCuarentena(g.tipo_contenido),
    );
    const prioritarios = todosLosGrupos.filter(
      (g) => !entraEnCuarentena(g.tipo_contenido),
    );
    todosLosGrupos = soloCuarentena
      ? conCuarentena
      : [...prioritarios, ...conCuarentena];
  }

  const total = todosLosGrupos.length;
  const desde = (pagina - 1) * limite;
  const grupos = todosLosGrupos.slice(desde, desde + limite);
  if (grupos.length === 0) return { items: [], total };

  const reportes = await prisma.reporte.findMany({
    where: {
      ...where,
      OR: grupos.map((g) => ({
        tipo_contenido: g.tipo_contenido,
        contenido_id: g.contenido_id,
      })),
    },
    select: {
      tipo_contenido: true,
      contenido_id: true,
      reportado_por: true,
      motivo: true,
      estado: true,
      eliminado_por: true,
      notificacion_estado: true,
      contenido_snapshot: true,
      creado_en: true,
    },
  });

  // vistas previas en vivo, una consulta por tipo
  const idsPorTipo = {};
  for (const g of grupos) {
    (idsPorTipo[g.tipo_contenido] ??= []).push(g.contenido_id);
  }
  const previewsPorTipo = {};
  await Promise.all(
    Object.entries(idsPorTipo).map(async ([t, ids]) => {
      previewsPorTipo[t] = await obtenerVistasContenido(t, ids);
    }),
  );

  const items = await Promise.all(grupos.map(async (g) => {
    const propios = reportes.filter(
      (r) =>
        r.tipo_contenido === g.tipo_contenido &&
        r.contenido_id === g.contenido_id,
    );

    const motivos = {};
    const estados = {};
    let correos_con_problema = 0;
    let correos_enviados = 0;
    for (const r of propios) {
      motivos[r.motivo] = (motivos[r.motivo] ?? 0) + 1;
      estados[r.estado] = (estados[r.estado] ?? 0) + 1;
      if (CORREO_CON_PROBLEMA.includes(r.notificacion_estado)) {
        correos_con_problema += 1;
      }
      if (r.notificacion_estado === ESTADOS_NOTIFICACION.ENVIADA) {
        correos_enviados += 1;
      }
    }

    const vivo = previewsPorTipo[g.tipo_contenido]?.get(g.contenido_id);
    const snapshot = propios.find((r) => r.contenido_snapshot)
      ?.contenido_snapshot;
    const existe = !!vivo && !vivo.eliminado;

    return {
      tipo_contenido: g.tipo_contenido,
      contenido_id: g.contenido_id,
      total_reportes: propios.length,
      // mismo criterio que reportesOcultos.js: personas distintas con
      // reporte pendiente. En el historial nunca hay cuarentena
      en_cuarentena:
        !esHistorial &&
        entraEnCuarentena(g.tipo_contenido) &&
        new Set(propios.map((r) => r.reportado_por)).size >=
        UMBRAL_CUARENTENA,
      prioritario: !esHistorial && !entraEnCuarentena(g.tipo_contenido),
      ultimo_en: g._max[campoOrden],
      motivos: Object.entries(motivos)
        .map(([motivo, cantidad]) => ({ motivo, cantidad }))
        .sort((a, b) => b.cantidad - a.cantidad),
      estados,
      correos_con_problema,
      correos_enviados,
      contenido_existe: existe,
      // solo en pendientes: en el historial ya no ayuda a decidir
      editado_despues:
        !esHistorial && existe
          ? await fueEditadoTrasReportes(
            g.tipo_contenido,
            g.contenido_id,
            propios,
          )
          : false,
      eliminado_por:
        propios.find((r) => r.eliminado_por)?.eliminado_por ?? null,
      titulo: existe
        ? extracto(vivo.texto)
        : (snapshot?.titulo ?? (vivo?.texto ? extracto(vivo.texto) : null)),
    };
  }));

  return { items, total };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Todos los reportes de un contenido (abiertos y cerrados) con lo que necesita
// el moderador para decidir. No incluye el snapshot repetido en cada reporte.
async function obtenerReportesDeContenido(tipo_contenido, contenido_id) {
  const reportes = await prisma.reporte.findMany({
    where: { tipo_contenido, contenido_id },
    orderBy: { creado_en: 'desc' },
    select: {
      id: true,
      motivo: true,
      detalle: true,
      estado: true,
      creado_en: true,
      revisado_en: true,
      nota_resolucion: true,
      respuesta_personalizada: true,
      eliminado_por: true,
      notificacion_estado: true,
      notificacion_intentos: true,
      notificacion_error: true,
      notificacion_enviada_en: true,
      contenido_snapshot: true,
      reportador: { select: AUTOR_PUBLICO_SELECT },
      revisor: { select: AUTOR_PUBLICO_SELECT },
    },
  });
  if (reportes.length === 0) {
    throw new NotFoundError('Reportes de este contenido');
  }

  const entrada = obtenerEntradaRegistro(tipo_contenido);
  const fila = await prisma[entrada.modelName].findUnique({
    where: { id: contenido_id },
  });
  const snapshot =
    reportes.find((r) => r.contenido_snapshot)?.contenido_snapshot ?? null;

  // un comentario eliminado lógicamente conserva su fila: no cuenta como existente
  const existe =
    !!fila && !(entrada.eliminadoField && fila[entrada.eliminadoField]);
  const autor_id = fila ? fila[entrada.ownerField] : snapshot?.autor_id;
  // rol y anonimización: el panel decide si ofrece «Sancionar»
  const filaAutor = autor_id
    ? await prisma.usuario.findUnique({
      where: { id: autor_id },
      select: { ...AUTOR_PUBLICO_SELECT, rol: true, anonimizado_en: true },
    })
    : null;
  const autor = filaAutor
    ? (({ anonimizado_en, ...resto }) => ({
      ...resto,
      anonimizado: !!anonimizado_en,
    }))(filaAutor)
    : null;

  // un comentario se abre en el contenido al que pertenece
  const padre =
    tipo_contenido === 'comentario'
      ? fila
        ? { tipo: fila.tipo_contenido, id: fila.contenido_id }
        : (snapshot?.padre ?? null)
      : null;

  // los pendientes se cierran juntos: comparten quién eliminó el contenido
  const eliminado_por =
    reportes.find((r) => r.eliminado_por)?.eliminado_por ?? null;

  // la imagen del comentario, si aún existe: el moderador ve lo reportado.
  // Si ya no existe, el snapshot (armado antes de borrarla) dice si tenía.
  let imagen = null;
  let tenia_imagen = false;
  if (tipo_contenido === 'comentario') {
    if (existe) {
      const archivo = await prisma.archivo.findFirst({
        where: { tipo_contenido: 'comentario', contenido_id },
      });
      imagen = archivo ? formatearArchivo(archivo) : null;
    } else {
      tenia_imagen = (snapshot?.archivos ?? 0) > 0;
    }
  }

  return {
    tipo_contenido,
    contenido_id,
    // cómo estaba al reportarse (vacío en reportes anteriores a la copia)
    versiones: await obtenerVersionesReportadas(
      tipo_contenido,
      contenido_id,
      reportes,
    ),
    contenido: {
      existe,
      titulo: existe
        ? extracto(fila[entrada.previewField])
        : (snapshot?.titulo ??
          (fila?.[entrada.previewField]
            ? extracto(fila[entrada.previewField])
            : null)),
      autor,
      padre,
      eliminado_por,
      imagen,
      tenia_imagen,
    },
    reportes: reportes.map(({ contenido_snapshot: _omitido, ...r }) => r),
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cierra TODOS los reportes pendientes de un contenido con un mismo resultado y
// un mismo mensaje; cada reportante recibe su propio correo.
async function cerrarReportesDeContenido({
  tipo_contenido,
  contenido_id,
  resultado,
  respuesta,
  revisor,
}) {
  const mensaje = resolverRespuesta(resultado, respuesta);

  // conflicto de interés: un moderador no resuelve reportes sobre su propio
  // contenido ni reportes que él mismo creó; debe resolverlo otro moderador
  const abiertos = await prisma.reporte.findMany({
    where: { tipo_contenido, contenido_id, estado: ESTADOS_REPORTE.PENDIENTE },
    select: { reportado_por: true, contenido_autor_id: true },
  });
  // otro administrador ya decidió (o eliminó el contenido) mientras este
  // tenía el detalle abierto: el mismo aviso para las tres opciones. Se vuelve
  // a comprobar dentro de cada transacción, por si los dos actúan a la vez.
  if (abiertos.length === 0) throw new ConflictError(MENSAJE_YA_RESUELTO);

  if (
    abiertos.some(
      (r) =>
        r.contenido_autor_id === revisor.id || r.reportado_por === revisor.id,
    )
  ) {
    throw new ForbiddenError(
      'No puedes resolver reportes sobre tu propio contenido ni reportes que tú creaste: debe resolverlo otro moderador',
    );
  }

  if (resultado === ESTADOS_REPORTE.CONTENIDO_ELIMINADO) {
    // El módulo, en su transacción: bloquea el contenido, comprueba que sigan
    // quedando reportes pendientes (si no, 409 y no borra), elimina y cierra
    // los reportes. Los correos salen después del commit.
    const inicio = new Date();
    await eliminarPorModeracion(tipo_contenido, contenido_id, revisor, mensaje);

    // los que cerró ESTE borrado (el aviso al moderador no puede adelantarse:
    // pudo llegar un reporte nuevo mientras decidía)
    const cerrados = await prisma.reporte.count({
      where: {
        tipo_contenido,
        contenido_id,
        estado: ESTADOS_REPORTE.CONTENIDO_ELIMINADO,
        revisado_por: revisor.id,
        revisado_en: { gte: inicio },
      },
    });
    logger.info('Contenido eliminado desde reportes', {
      tipo_contenido,
      contenido_id,
      revisor_id: revisor.id,
      cantidad: cerrados,
      respuesta_personalizada: mensaje.personalizada,
    });
    return { resultado, reportes_cerrados: cerrados };
  }

  const ids = await prisma.$transaction(async (tx) => {
    // serializa cierres simultáneos del mismo contenido
    await bloquearContenido(tipo_contenido, contenido_id, tx);

    const pendientes = await tx.reporte.findMany({
      where: { tipo_contenido, contenido_id, estado: ESTADOS_REPORTE.PENDIENTE },
      select: { id: true, contenido_autor_id: true },
    });
    if (pendientes.length === 0) {
      throw new ConflictError(MENSAJE_YA_RESUELTO);
    }
    const idsPendientes = pendientes.map((r) => r.id);

    await tx.reporte.updateMany({
      where: { id: { in: idsPendientes }, estado: ESTADOS_REPORTE.PENDIENTE },
      data: {
        estado: resultado,
        revisado_por: revisor.id,
        revisado_en: new Date(),
        nota_resolucion: mensaje.texto,
        respuesta_personalizada: mensaje.personalizada,
        notificacion_estado: ESTADOS_NOTIFICACION.PENDIENTE,
      },
    });
    await registrarAccionAdmin(tx, {
      admin_id: revisor.id,
      tipo: TIPOS_ACCION_ADMIN.REPORTES_CERRADOS,
      entidad_tipo: tipo_contenido,
      entidad_id: contenido_id,
      afectado_id:
        pendientes.find((r) => r.contenido_autor_id)?.contenido_autor_id ??
        null,
      detalle: {
        resultado,
        cantidad: idsPendientes.length,
        reportes: idsPendientes,
      },
    });
    return idsPendientes;
  });

  // después del commit: ni el correo puede revertir ni retrasar el cierre
  notificarReportesCerrados(ids);
  logger.info('Reportes cerrados', {
    tipo_contenido,
    contenido_id,
    resultado,
    revisor_id: revisor.id,
    cantidad: ids.length,
    respuesta_personalizada: mensaje.personalizada,
  });

  return { resultado, reportes_cerrados: ids.length };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Eliminación directa, con motivo y sin pasar por la pantalla de reportes. Si
// el contenido tenía reportes pendientes, el mismo borrado los cierra y avisa
// a quienes reportaron. Devuelve lo que devuelva el módulo (el comentario lo
// necesita para actualizar el árbol) o null.
async function eliminarContenidoDirecto({
  tipo_contenido,
  contenido_id,
  clase,
  motivo,
  nota,
  revisor,
}) {
  const autor_id = await obtenerPropietarioContenido(
    tipo_contenido,
    contenido_id,
  );
  if (autor_id === revisor.id) {
    throw new BadRequestError(
      'Es tu propio contenido: elimínalo con la opción «Eliminar»',
    );
  }

  const resultado = await eliminarPorModeracion(
    tipo_contenido,
    contenido_id,
    revisor,
    contextoDirecto({ clase, motivo, nota }),
  );
  logger.info('Contenido eliminado por moderación directa', {
    tipo_contenido,
    contenido_id,
    revisor_id: revisor.id,
    clase,
    motivo,
  });
  return resultado ?? null;
}

// Reintenta el correo de UN reporte (fallido, pendiente o atascado). Espera el
// envío: el moderador ve el resultado.
async function reintentarCorreoReporte(reporte_id) {
  const reporte = await prisma.reporte.findUnique({
    where: { id: reporte_id },
    select: { id: true },
  });
  if (!reporte) throw new NotFoundError('Reporte');

  const estado = await enviarNotificacion(reporte_id);
  if (estado === null) {
    throw new ConflictError(
      'El correo de este reporte no se puede reintentar: ya se envió, está en curso o no corresponde',
    );
  }
  return { notificacion_estado: estado };
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  obtenerRespuestasPredeterminadas,
  listarReportesAgrupados,
  obtenerReportesDeContenido,
  cerrarReportesDeContenido,
  eliminarContenidoDirecto,
  reintentarCorreoReporte,
};