import { prisma } from '../../config/configDb.js';
import { Prisma } from '@prisma/client';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/appError.js';
import {
  verificarContenidoExiste,
  bloquearContenido,
  registrarHidratadorGuardados,
  obtenerPreviewsContenido,
  ejecutarAlEliminarComentario,
  notificarInteraccion,
  registrarEliminadorModeracion,
  registrarPermisoAdjuntos,
  obtenerEntradaRegistro,
  textoPreview,
} from '../content/contentRegistry.js';
import { copiarContenido } from '../content/copiaContenido.js';
import { eliminarInteracciones } from '../content/contentCleanup.js';
import {
  cerrarReportesPorEliminacion,
  exigirReportesPendientes,
} from '../moderation/reports.closure.js';
import { notificarReportesCerrados } from '../moderation/reports.notifications.js';
import {
  registrarAccionAdmin,
  TIPOS_ACCION_ADMIN,
} from '../moderation/adminActions.js';
import { recortar } from '../content/extracto.js';
import { obtenerMisInteracciones } from '../content/contentEnrichment.js';
import { esStaff } from '../auth/permissions.js';
import { AUTOR_PUBLICO_SELECT } from '../content/selects.js';
import {
  MAX_NIVEL_COMENTARIO,
  RESPUESTAS_PRECARGADAS,
  NIVELES_PRECARGADOS,
  TIPOS_SIN_IMAGEN,
} from './comments.constants.js';
import { codificarCursor, decodificarCursor } from './comments.cursor.js';
import { avisarEliminacionAlAutor } from '../moderation/moderation.notices.js';
import {
  detalleEliminacion,
  esLimpieza,
  exigirContexto,
  vieneDeReportes,
} from '../moderation/eliminacion.js';
import { borrarAvisosDeComentarios } from '../notifications/notificarComentario.js';
import {
  borrarArchivosFisicos,
  datosArchivo,
  formatearArchivo,
} from '../files/files.service.js';
import {
  idsReportadosPor,
  idsEnCuarentena,
  revisarCuarentena,
  motivosOcultos,
} from '../moderation/reportesOcultos.js';

//* el comentario también muestra el personaje (avatar) de quien lo escribió
const AUTOR_COMENTARIO_SELECT = {
  ...AUTOR_PUBLICO_SELECT,
  perfil: { select: { nombre_usuario: true, avatar: true } },
  usuario_carrera: {
    take: 1,
    select: { carrera: { select: { codigo: true } } },
  },
};

const INCLUDE_COMENTARIO = {
  autor: { select: AUTOR_COMENTARIO_SELECT },
  _count: { select: { respuestas: true } },
};

const ORDER_BY = {
  mejores: [{ votos_neto: 'desc' }, { creado_en: 'asc' }, { id: 'asc' }],
  nuevos: [{ creado_en: 'desc' }, { id: 'desc' }],
  antiguos: [{ creado_en: 'asc' }, { id: 'asc' }],
};

// mismo orden que ORDER_BY, para la consulta con ROW_NUMBER (lista blanca fija:
// nunca se interpola texto del cliente)
const ORDER_SQL = {
  mejores: Prisma.sql`votos_neto DESC, creado_en ASC, id ASC`,
  nuevos: Prisma.sql`creado_en DESC, id DESC`,
  antiguos: Prisma.sql`creado_en ASC, id ASC`,
};

// Imagen de cada comentario (máximo 1): Map comentario_id → archivo.
// Una consulta para todos los ids, no una por comentario.
async function mapaImagenes(ids, client = prisma) {
  if (ids.length === 0) return new Map();
  const archivos = await client.archivo.findMany({
    where: { tipo_contenido: 'comentario', contenido_id: { in: ids } },
  });
  return new Map(archivos.map((a) => [a.contenido_id, a]));
}

// Borra las filas de imagen de esos comentarios y devuelve los archivos, para
// borrarlos del disco DESPUÉS del commit (como al eliminar una publicación).
async function quitarImagenes(tx, ids) {
  const archivos = await tx.archivo.findMany({
    where: { tipo_contenido: 'comentario', contenido_id: { in: ids } },
  });
  if (archivos.length > 0) {
    await tx.archivo.deleteMany({
      where: { id: { in: archivos.map((a) => a.id) } },
    });
  }
  return archivos;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarComentarios({
  tipo_contenido,
  contenido_id,
  usuario_id,
  rol,
  orden,
  limite,
  cursor,
}) {
  await verificarContenidoExiste(tipo_contenido, contenido_id);
  // publicación en cuarentena: sus comentarios siguen la regla de su detalle
  await revisarCuarentena(tipo_contenido, contenido_id, {
    id: usuario_id,
    rol,
  });
  return paginarComentarios({
    filtro: { tipo_contenido, contenido_id, padre_id: null },
    orden,
    limite,
    cursor,
    usuario_id,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Respuestas directas de un comentario ("ver más respuestas").
async function listarRespuestas({
  comentario_id,
  usuario_id,
  rol,
  orden,
  limite,
  cursor,
}) {
  const padre = await prisma.comentario.findUnique({
    where: { id: comentario_id },
    select: { id: true, tipo_contenido: true, contenido_id: true },
  });
  if (!padre) throw new NotFoundError('Comentario');
  await revisarCuarentena(padre.tipo_contenido, padre.contenido_id, {
    id: usuario_id,
    rol,
  });

  return paginarComentarios({
    filtro: { padre_id: comentario_id },
    orden,
    limite,
    cursor,
    usuario_id,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Un comentario con sus respuestas precargadas (mismo formato que la lista).
// Lo usa el foro para mostrar la respuesta aceptada fijada arriba del hilo.
async function obtenerComentarioConArbol(
  comentario_id,
  usuario_id,
  orden = 'mejores',
) {
  const { items } = await paginarComentarios({
    filtro: { id: comentario_id },
    orden,
    limite: 1,
    usuario_id,
  });
  return items[0] ?? null;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Comentarios en cuarentena, separados según quién mira: `ajena` se arma como
// aviso; `propia` se ve normal, con la marca oculto_para_otros. La ven así su
// autor y el staff (que también modera desde el hilo). Las filas traen
// autor_id porque findMany incluye los escalares.
async function separarCuarentena(comentarios, cuarentena, usuario_id) {
  const enCuarentena = new Set(cuarentena);
  const ajena = new Set();
  const propia = new Set();
  for (const c of comentarios) {
    if (!enCuarentena.has(c.id)) continue;
    (c.autor_id === usuario_id ? propia : ajena).add(c.id);
  }
  // el rol solo se consulta si hay algo que el staff vería distinto
  if (ajena.size > 0 && (await esStaffUsuario(usuario_id))) {
    for (const id of ajena) propia.add(id);
    ajena.clear();
  }
  return { ajena, propia };
}

async function esStaffUsuario(usuario_id) {
  if (!usuario_id) return false;
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuario_id },
    select: { rol: true },
  });
  return esStaff(usuario?.rol);
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function paginarComentarios({
  filtro,
  orden,
  limite,
  cursor,
  usuario_id,
}) {
  const where = cursor
    ? {
      AND: [
        filtro,
        condicionDespuesDe(orden, decodificarCursor(cursor, orden)),
      ],
    }
    : filtro;

  // se pide uno de más para saber si hay página siguiente sin hacer un count
  const filas = await prisma.comentario.findMany({
    where,
    orderBy: ORDER_BY[orden],
    take: limite + 1,
    include: INCLUDE_COMENTARIO,
  });
  const hayMas = filas.length > limite;
  const pagina = hayMas ? filas.slice(0, limite) : filas;

  const todas = await agregarRespuestasPrecargadas(pagina, orden);
  const ids = todas.map((c) => c.id);
  const [{ mapVotos, setGuardados }, mapImagenesIds, reportados, cuarentena] =
    await Promise.all([
      obtenerMisInteracciones('comentario', ids, usuario_id),
      mapaImagenes(ids),
      idsReportadosPor(usuario_id, 'comentario'),
      idsEnCuarentena('comentario'),
    ]);

  const { ajena, propia } = await separarCuarentena(
    todas,
    cuarentena,
    usuario_id,
  );
  const ultimo = pagina.at(-1);
  return {
    items: construirArbolComentarios(
      todas,
      mapVotos,
      setGuardados,
      mapImagenesIds,
      new Set(reportados),
      ajena,
      propia,
    ),
    meta: {
      limite,
      hasNext: hayMas,
      nextCursor: hayMas
        ? codificarCursor({
          v: ultimo.votos_neto,
          c: ultimo.creado_en.toISOString(),
          id: ultimo.id,
        })
        : null,
    },
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// "Lo que viene después del cursor" según el orden. Es paginación por claves:
// compara contra el último comentario visto, no cuenta filas.
function condicionDespuesDe(orden, cursor) {
  const fecha = new Date(cursor.c);

  if (orden === 'mejores') {
    return {
      OR: [
        { votos_neto: { lt: cursor.v } },
        { votos_neto: cursor.v, creado_en: { gt: fecha } },
        { votos_neto: cursor.v, creado_en: fecha, id: { gt: cursor.id } },
      ],
    };
  }
  if (orden === 'nuevos') {
    return {
      OR: [
        { creado_en: { lt: fecha } },
        { creado_en: fecha, id: { lt: cursor.id } },
      ],
    };
  }
  return {
    OR: [
      { creado_en: { gt: fecha } },
      { creado_en: fecha, id: { gt: cursor.id } },
    ],
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Agrega, nivel por nivel, las mejores respuestas de cada comentario.
// Una consulta por nivel (no una por comentario).
async function agregarRespuestasPrecargadas(raices, orden) {
  const todas = [...raices];
  let padres = raices.filter((c) => c._count.respuestas > 0).map((c) => c.id);

  for (let i = 0; i < NIVELES_PRECARGADOS && padres.length > 0; i++) {
    const hijos = await cargarMejoresRespuestas(padres, orden);
    todas.push(...hijos);
    padres = hijos.filter((c) => c._count.respuestas > 0).map((c) => c.id);
  }
  return todas;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Las N primeras respuestas de CADA padre, en una sola consulta.
// ROW_NUMBER numera las respuestas dentro de cada padre según el orden elegido.
async function cargarMejoresRespuestas(padreIds, orden) {
  const ranking = await prisma.$queryRaw`
    SELECT id, pos FROM (
      SELECT id,
             ROW_NUMBER() OVER (PARTITION BY padre_id ORDER BY ${ORDER_SQL[orden]}) AS pos
      FROM comentarios
      WHERE padre_id IN (${Prisma.join(padreIds)})
    ) AS ranked
    WHERE pos <= ${RESPUESTAS_PRECARGADAS}::int`;
  if (ranking.length === 0) return [];

  const posicion = new Map(ranking.map((r) => [r.id, Number(r.pos)]));
  const hijos = await prisma.comentario.findMany({
    where: { id: { in: [...posicion.keys()] } },
    include: INCLUDE_COMENTARIO,
  });
  // el orden relativo entre hermanos se conserva al armar el árbol
  return hijos.sort((a, b) => posicion.get(a.id) - posicion.get(b.id));
}
// ────────────────────────────────────────────────────────────────────────────────────────
// setOcultos: comentarios que reportó quien consulta; setCuarentena: en
// cuarentena y de otra persona. Ambos se arman como aviso.
function construirArbolComentarios(
  comentarios,
  mapVotos = new Map(),
  setGuardados = new Set(),
  mapImagenesIds = new Map(),
  setOcultos = new Set(),
  setCuarentena = new Set(),
  setCuarentenaPropia = new Set(),
) {
  const nodosPorId = new Map();
  const raices = [];

  for (const c of comentarios) {
    nodosPorId.set(c.id, {
      ...formatearComentario(c, {
        mi_voto: mapVotos.get(c.id) ?? null,
        esta_guardado: setGuardados.has(c.id),
        imagen: mapImagenesIds.get(c.id) ?? null,
        oculto: setOcultos.has(c.id),
        cuarentena: setCuarentena.has(c.id),
        cuarentena_propia: setCuarentenaPropia.has(c.id),
      }),
      respuestas: [],
    });
  }

  for (const c of comentarios) {
    const nodo = nodosPorId.get(c.id);
    const padre = c.padre_id ? nodosPorId.get(c.padre_id) : null;
    if (padre) {
      padre.respuestas.push(nodo);
    } else {
      raices.push(nodo);
    }
  }

  return raices;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearComentario({
  autor_id,
  rol,
  tipo_contenido,
  contenido_id,
  contenido,
  padre_id,
  imagen = null,
}) {
  // texto o imagen: un comentario no puede quedar vacío
  if (!contenido && !imagen) {
    throw new BadRequestError('El comentario no puede estar vacío');
  }
  if (imagen && TIPOS_SIN_IMAGEN.includes(tipo_contenido)) {
    throw new BadRequestError('Estos comentarios no admiten imágenes');
  }

  await verificarContenidoExiste(tipo_contenido, contenido_id);
  // en cuarentena no se comenta: misma regla que su detalle y su lista de
  // comentarios (autor, participantes y staff sí; el resto, 403). Responder a
  // un comentario en cuarentena tampoco.
  const usuario = { id: autor_id, rol };
  await revisarCuarentena(tipo_contenido, contenido_id, usuario);
  if (padre_id) await revisarCuarentena('comentario', padre_id, usuario);
  // antes de la transacción: si el tipo de archivo no se reconoce, falla
  // sin haber creado nada (y limpiarArchivosSiFalla borra el archivo)
  const datosImagen = imagen ? datosArchivo(imagen) : null;

  const { comentario, archivo } = await prisma.$transaction(async (tx) => {
    // Bloquea la publicación: si se está eliminando, espera y recibe 404 en
    // vez de dejar un comentario huérfano (la tabla es polimórfica, sin FK).
    // ORDEN DE LOCKS: publicación -> comentario padre, el mismo que
    // eliminarContenido. aceptarRespuesta usa el inverso (comentario -> hilo):
    // si coinciden, PostgreSQL aborta una de las dos (no corrompe datos).
    await bloquearContenido(tipo_contenido, contenido_id, tx);

    let nivel = 0;
    if (padre_id) {
      // bloquea al padre: si el autor lo está borrando, esperamos a que termine
      // (y lo vemos eliminado o inexistente); y si lo borra después, su conteo
      // de respuestas ya incluye esta (si no, la FK la dejaría huérfana)
      await bloquearContenido('comentario', padre_id, tx);

      const padre = await tx.comentario.findUnique({
        where: { id: padre_id },
      });
      if (padre.eliminado) {
        throw new BadRequestError(
          'No puedes responder a un comentario eliminado',
        );
      }
      if (
        padre.tipo_contenido !== tipo_contenido ||
        padre.contenido_id !== contenido_id
      ) {
        throw new BadRequestError(
          'El comentario padre no pertenece a este contenido',
        );
      }
      nivel = padre.nivel + 1;
      if (nivel > MAX_NIVEL_COMENTARIO) {
        throw new BadRequestError(
          `Se alcanzó el máximo de ${MAX_NIVEL_COMENTARIO} niveles de respuestas`,
        );
      }
    }

    const comentario = await tx.comentario.create({
      data: {
        autor_id,
        tipo_contenido,
        contenido_id,
        contenido,
        padre_id: padre_id || null,
        nivel,
      },
      include: INCLUDE_COMENTARIO,
    });
    // comentario e imagen en la misma transacción: o quedan los dos o ninguno
    const archivo = datosImagen
      ? await tx.archivo.create({
        data: {
          tipo_contenido: 'comentario',
          contenido_id: comentario.id,
          ...datosImagen,
        },
      })
      : null;
    return { comentario, archivo };
  });

  await notificarInteraccion(tipo_contenido, {
    clase: 'comentario',
    usuario_id: autor_id,
    contenido_id,
    comentario_id: comentario.id,
    padre_id: padre_id || null,
  });

  return formatearComentario(comentario, { imagen: archivo });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function editarComentario(
  comentario_id,
  usuario_id,
  { contenido, quitar_imagen = false },
) {
  const comentario = await prisma.comentario.findUnique({
    where: { id: comentario_id },
  });
  if (!comentario) throw new NotFoundError('Comentario');

  // solo el autor edita (ni siquiera staff: moderar es borrar, no reescribir)
  if (comentario.autor_id !== usuario_id) {
    throw new ForbiddenError('No tienes permiso para editar este comentario');
  }

  if (comentario.eliminado) {
    throw new BadRequestError('No puedes editar un comentario eliminado');
  }

  const { actualizado, imagen, quitada } = await prisma.$transaction(
    async (tx) => {
      // bloquea el comentario: una eliminación simultánea no ve una imagen
      // a medio quitar (ni esta edición una imagen ya borrada)
      await bloquearContenido('comentario', comentario_id, tx);

      const [imagen] = await tx.archivo.findMany({
        where: { tipo_contenido: 'comentario', contenido_id: comentario_id },
      });
      const quitar = Boolean(quitar_imagen && imagen);

      // texto o imagen: la edición no puede dejarlo vacío
      if (!contenido && (!imagen || quitar)) {
        throw new BadRequestError('El comentario no puede quedar vacío');
      }

      if (quitar) await tx.archivo.delete({ where: { id: imagen.id } });

      const actualizado = await tx.comentario.update({
        where: { id: comentario_id },
        data: { contenido, editado_en: new Date() },
        include: INCLUDE_COMENTARIO,
      });
      return {
        actualizado,
        imagen: quitar ? null : (imagen ?? null),
        quitada: quitar ? imagen : null,
      };
    },
  );

  // después del commit: si el disco falla, la BD ya quedó coherente
  if (quitada) await borrarArchivosFisicos([quitada]);

  return formatearComentario(actualizado, { imagen });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarComentario(
  comentario_id,
  usuario_id,
  rol,
  { respuesta = null } = {},
) {
  const comentario = await prisma.comentario.findUnique({
    where: { id: comentario_id },
  });
  if (!comentario) throw new NotFoundError('Comentario');
  if (comentario.eliminado) {
    throw new BadRequestError('Este comentario ya fue eliminado');
  }

  const esAutor = comentario.autor_id === usuario_id;
  if (!esAutor && !esStaff(rol)) {
    throw new ForbiddenError('No tienes permiso para eliminar este comentario');
  }
  if (!esAutor) exigirContexto(respuesta);

  // todo en una transacción: el conteo de respuestas y el borrado ven lo mismo
  let reportesANotificar = [];

  const { archivos, ...resultado } = await prisma.$transaction(async (tx) => {
    // bloquea el comentario: si alguien le está respondiendo, esperamos a que
    // termine y el conteo ya incluye esa respuesta (si no, el borrado real
    // la dejaría huérfana)
    await bloquearContenido('comentario', comentario_id, tx);
    const vigente = await tx.comentario.findUnique({
      where: { id: comentario_id },
      select: { eliminado: true },
    });
    if (vigente.eliminado) {
      throw new BadRequestError('Este comentario ya fue eliminado');
    }

    // desde la pantalla de reportes: si otro moderador ya cerró los reportes
    // mientras tanto, no se elimina. La eliminación directa no los necesita
    if (vieneDeReportes(respuesta)) {
      await exigirReportesPendientes(tx, 'comentario', comentario_id);
    }

    const cantidadRespuestas = await tx.comentario.count({
      where: { padre_id: comentario_id },
    });

    // borrado real: solo el autor, y solo si nadie respondió
    if (esAutor && cantidadRespuestas === 0) {
      await cerrarReportesPorEliminacion(tx, {
        tipo_contenido: 'comentario',
        ids: [comentario_id],
        por_moderacion: false,
      });
      await eliminarInteracciones(tx, 'comentario', [comentario_id]);
      const archivos = await quitarImagenes(tx, [comentario_id]);
      await tx.comentario.delete({ where: { id: comentario_id } });
      await ejecutarAlEliminarComentario(tx, comentario);
      const podados = await podarAncestrosEliminados(tx, comentario.padre_id);
      await borrarAvisosDeComentarios(tx, [comentario_id, ...podados]);
      return {
        eliminado_permanente: true,
        comentario: null,
        ids_eliminados: [comentario_id, ...podados],
        archivos,
      };
    }

    // borrado lógico: queda como fantasma para no romper el hilo.
    // El autor vacía su texto; si modera el staff, el texto se conserva como
    // evidencia (el cliente nunca lo recibe, ver formatearComentario).
    const cierre = await cerrarReportesPorEliminacion(tx, {
      tipo_contenido: 'comentario',
      ids: [comentario_id],
      por_moderacion: !esAutor,
      revisor_id: usuario_id,
      respuesta,
    });
    reportesANotificar = cierre.reportes_a_notificar;

    // un comentario que es solo imagen se registra y se avisa como "[Imagen]"
    const vistaPrevia = textoPreview(
      obtenerEntradaRegistro('comentario'),
      comentario.contenido ?? '',
    );

    if (!esAutor) {
      const copiado = await copiarContenido('comentario', comentario_id, tx);
      await registrarAccionAdmin(tx, {
        admin_id: usuario_id,
        tipo: TIPOS_ACCION_ADMIN.COMENTARIO_ELIMINADO,
        entidad_tipo: 'comentario',
        entidad_id: comentario_id,
        afectado_id: comentario.autor_id,
        detalle: {
          extracto: recortar(vistaPrevia, 280).texto,
          ...detalleEliminacion(respuesta, {
            reportes: cierre.reportes_a_notificar,
            copia: copiado?.copia ?? null,
          }),
        },
      });
      // aviso por campana al autor (misma transacción que el borrado)
      await avisarEliminacionAlAutor(tx, {
        autor_id: comentario.autor_id,
        tipo_contenido: 'comentario',
        texto: vistaPrevia,
        por_limpieza: esLimpieza(respuesta),
      });
    }

    await tx.guardado.deleteMany({
      where: { tipo_contenido: 'comentario', contenido_id: comentario_id },
    });
    // el fantasma no conserva la imagen, ni si lo elimina el autor ni si
    // lo elimina moderación. Si estaba reportada, el archivo queda como
    // evidencia hasta su plazo (borrarArchivosFisicos)
    const archivos = await quitarImagenes(tx, [comentario_id]);
    const actualizado = await tx.comentario.update({
      where: { id: comentario_id },
      data: {
        eliminado: true,
        eliminado_por_id: usuario_id,
        eliminado_en: new Date(),
        votos_neto: 0, // un eliminado no debe quedar arriba en "Mejores"
        ...(esAutor && { contenido: '' }),
      },
      include: INCLUDE_COMENTARIO,
    });
    await ejecutarAlEliminarComentario(tx, comentario);
    await borrarAvisosDeComentarios(tx, [comentario_id]);
    return {
      eliminado_permanente: false,
      comentario: formatearComentario(actualizado),
      ids_eliminados: [],
      archivos,
    };
  });

  // después del commit; el resultado que recibe el cliente no cambia
  // (`archivos` se separa arriba: es interno, no va en la respuesta)
  notificarReportesCerrados(reportesANotificar);
  await borrarArchivosFisicos(archivos);
  return resultado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Sube por la cadena de padres borrando los fantasmas que quedaron sin respuestas.
// Solo poda los que eliminó su propio autor (los de moderación se conservan).
// Devuelve los ids borrados para que el cliente los saque del árbol.
async function podarAncestrosEliminados(tx, padre_id) {
  const podados = [];
  let actualId = padre_id;

  while (actualId) {
    const padre = await tx.comentario.findUnique({
      where: { id: actualId },
      select: {
        id: true,
        autor_id: true,
        eliminado: true,
        eliminado_por_id: true,
        padre_id: true,
        _count: { select: { respuestas: true } },
      },
    });

    const podable =
      padre &&
      padre.eliminado &&
      padre._count.respuestas === 0 &&
      (!padre.eliminado_por_id || padre.eliminado_por_id === padre.autor_id);
    if (!podable) break;

    await cerrarReportesPorEliminacion(tx, {
      tipo_contenido: 'comentario',
      ids: [padre.id],
      por_moderacion: false,
      por_arrastre: true,
    });
    await eliminarInteracciones(tx, 'comentario', [padre.id]);
    await tx.comentario.delete({ where: { id: padre.id } });
    podados.push(padre.id);
    actualId = padre.padre_id;
  }
  return podados;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Un comentario con el camino hasta su raíz (como el enlace permanente de Reddit):
// ancestros + el comentario + sus mejores respuestas. Los hermanos no se incluyen:
// cada ancestro trae `respuestas_count` para que "Ver más respuestas" los cargue.
async function obtenerContextoComentario({
  comentario_id,
  usuario_id,
  rol,
  orden = 'mejores',
}) {
  // raíz -> comentario, en una sola consulta (la profundidad máxima es MAX_NIVEL_COMENTARIO)
  const cadena = await prisma.$queryRaw`
    WITH RECURSIVE cadena AS (
      SELECT id, padre_id, 0 AS distancia
      FROM comentarios WHERE id = ${comentario_id}
      UNION ALL
      SELECT c.id, c.padre_id, cadena.distancia + 1
      FROM comentarios c JOIN cadena ON c.id = cadena.padre_id
    )
    SELECT id FROM cadena ORDER BY distancia DESC`;
  if (cadena.length === 0) throw new NotFoundError('Comentario');

  const ids = cadena.map((f) => f.id);
  const filas = await prisma.comentario.findMany({
    where: { id: { in: ids } },
    include: INCLUDE_COMENTARIO,
  });
  const porId = new Map(filas.map((f) => [f.id, f]));
  const objetivo = porId.get(comentario_id);
  if (!objetivo) throw new NotFoundError('Comentario');
  await revisarCuarentena(objetivo.tipo_contenido, objetivo.contenido_id, {
    id: usuario_id,
    rol,
  });

  const ancestros = ids
    .slice(0, -1)
    .map((id) => porId.get(id))
    .filter(Boolean);

  // el comentario con sus respuestas precargadas, igual que en la lista
  const desdeObjetivo = await agregarRespuestasPrecargadas([objetivo], orden);
  const todas = [...ancestros, ...desdeObjetivo];

  const idsTodas = todas.map((c) => c.id);
  const [{ mapVotos, setGuardados }, mapImagenesIds, reportados, cuarentena] =
    await Promise.all([
      obtenerMisInteracciones('comentario', idsTodas, usuario_id),
      mapaImagenes(idsTodas),
      idsReportadosPor(usuario_id, 'comentario'),
      idsEnCuarentena('comentario'),
    ]);
  const { ajena, propia } = await separarCuarentena(
    todas,
    cuarentena,
    usuario_id,
  );
  const [raiz] = construirArbolComentarios(
    todas,
    mapVotos,
    setGuardados,
    mapImagenesIds,
    new Set(reportados),
    ajena,
    propia,
  );

  return {
    raiz,
    ruta: ids, // ids de la raíz al comentario
    contenido: {
      tipo_contenido: objetivo.tipo_contenido,
      contenido_id: objetivo.contenido_id,
    },
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function hidratarComentariosGuardados(ids, usuario_id) {
  const comentarios = await prisma.comentario.findMany({
    where: { id: { in: ids } },
    include: INCLUDE_COMENTARIO,
  });

  const mapComentarios = Object.fromEntries(comentarios.map((c) => [c.id, c]));

  const [{ mapVotos }, mapImagenesIds] = await Promise.all([
    obtenerMisInteracciones('comentario', ids, usuario_id),
    mapaImagenes(ids),
  ]);

  // agrupa los ids por el tipo de contenido al que pertenece cada comentario
  const idsPorTipo = new Map();
  for (const c of comentarios) {
    if (!idsPorTipo.has(c.tipo_contenido)) {
      idsPorTipo.set(c.tipo_contenido, new Set());
    }
    idsPorTipo.get(c.tipo_contenido).add(c.contenido_id);
  }

  // "tipo:id" -> título (o el campo previewField que defina el registro), y
  // "tipo:id" -> por qué quien mira no ve esa publicación (reportada o en
  // cuarentena): su título no se muestra
  const previews = new Map();
  const ocultos = new Map();
  for (const [tipo, setIds] of idsPorTipo) {
    const idsPadre = [...setIds];
    const [mapa, motivos] = await Promise.all([
      obtenerPreviewsContenido(tipo, idsPadre),
      motivosOcultos(usuario_id, tipo, idsPadre),
    ]);
    for (const [id, titulo] of mapa) previews.set(`${tipo}:${id}`, titulo);
    for (const [id, motivo] of motivos) ocultos.set(`${tipo}:${id}`, motivo);
  }

  return ids
    .filter((id) => mapComentarios[id])
    .map((id) => {
      const c = mapComentarios[id];
      const clave = `${c.tipo_contenido}:${c.contenido_id}`;
      return {
        ...formatearComentario(c, {
          mi_voto: mapVotos.get(id) ?? null,
          esta_guardado: true,
          imagen: mapImagenesIds.get(id) ?? null,
        }),
        contenido_padre: previews.has(clave)
          ? {
            tipo_contenido: c.tipo_contenido,
            id: c.contenido_id,
            titulo: ocultos.has(clave) ? null : previews.get(clave),
            oculto: ocultos.get(clave) ?? null,
          }
          : null,
      };
    });
}
// ────────────────────────────────────────────────────────────────────────────────────────
function formatearComentario(
  comentario,
  {
    mi_voto = null,
    esta_guardado = false,
    imagen = null,
    oculto = false,
    cuarentena = false,
    cuarentena_propia = false,
  } = {},
) {
  if (comentario.eliminado) {
    return {
      id: comentario.id,
      tipo_contenido: 'comentario',
      contenido: null,
      imagen: null,
      votos_neto: comentario.votos_neto,
      mi_voto: null,
      esta_guardado,
      nivel: comentario.nivel,
      respuestas_count: comentario._count?.respuestas ?? 0,
      creado_en: comentario.creado_en,
      editado_en: null, // un comentario eliminado no muestra "(editado)"
      eliminado: true,
      eliminado_por:
        comentario.eliminado_por_id &&
          comentario.eliminado_por_id !== comentario.autor_id
          ? 'moderacion'
          : 'autor',
      autor: null,
    };
  }

  // sin texto, imagen ni autor: lo reportó quien consulta, o está en
  // cuarentena (oculto para todos menos su autor hasta que moderación revise).
  // Sus respuestas siguen visibles.
  if (oculto || cuarentena) {
    return {
      id: comentario.id,
      tipo_contenido: 'comentario',
      contenido: null,
      imagen: null,
      votos_neto: comentario.votos_neto,
      mi_voto: null,
      esta_guardado,
      nivel: comentario.nivel,
      respuestas_count: comentario._count?.respuestas ?? 0,
      creado_en: comentario.creado_en,
      editado_en: null,
      eliminado: false,
      eliminado_por: null,
      // si las dos aplican, gana el aviso de quien reportó
      oculto_por_reporte: oculto,
      en_cuarentena: !oculto,
      autor: null,
    };
  }

  return {
    id: comentario.id,
    tipo_contenido: 'comentario',
    contenido: comentario.contenido,
    imagen: imagen ? formatearArchivo(imagen) : null,
    votos_neto: comentario.votos_neto,
    mi_voto,
    esta_guardado,
    nivel: comentario.nivel,
    respuestas_count: comentario._count?.respuestas ?? 0,
    creado_en: comentario.creado_en,
    editado_en: comentario.editado_en,
    eliminado: false,
    eliminado_por: null,
    // propio y en cuarentena: su autor lo ve, con un aviso
    oculto_para_otros: cuarentena_propia,
    autor: {
      id: comentario.autor.id,
      nombre_usuario: comentario.autor.perfil?.nombre_usuario,
      avatar: comentario.autor.perfil?.avatar ?? null,
      carrera: comentario.autor.usuario_carrera?.[0]?.carrera ?? null,
    },
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
registrarHidratadorGuardados('comentario', hidratarComentariosGuardados);

// la pantalla de reportes elimina por moderación a través del registry
registrarEliminadorModeracion('comentario', (id, usuario, respuesta) =>
  eliminarComentario(id, usuario.id, usuario.rol, { respuesta }),
);

// La imagen de un comentario solo entra al crearlo (POST de comentarios, con
// su límite de 5 MB) y solo sale al editarlo o eliminarlo. La ruta genérica
// de archivos queda cerrada: subir por ahí saltaría el límite, y quitar
// podría dejar un comentario sin texto ni imagen.
registrarPermisoAdjuntos('comentario', () => false);
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  listarComentarios,
  listarRespuestas,
  obtenerComentarioConArbol,
  crearComentario,
  editarComentario,
  eliminarComentario,
  obtenerContextoComentario,
  formatearComentario,
};