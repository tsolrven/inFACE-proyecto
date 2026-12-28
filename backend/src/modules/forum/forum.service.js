import { prisma } from '../../config/configDb.js';
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
} from '../../errors/appError.js';
import logger from '../../lib/logger.js';
import {
  borrarArchivosFisicos,
  formatearArchivo,
  datosArchivo,
} from '../../shared/files/files.service.js';
import { eliminarContenido } from '../../shared/content/contentCleanup.js';
import {
  registrarHidratadorGuardados,
  registrarFiltroGuardados,
  registrarEstadisticas,
  registrarOyenteInteraccion,
  registrarAlEliminarComentario,
  registrarEliminadorModeracion,
  bloquearContenido,
} from '../../shared/content/contentRegistry.js';
import { obtenerComentarioConArbol } from '../../shared/comments/comments.service.js';
import { obtenerEnriquecimiento } from '../../shared/content/contentEnrichment.js';
import { esStaff } from '../../shared/auth/permissions.js';
import { exigirRamoDeSuCarrera } from '../../shared/content/ramos.js';
import {
  AUTOR_CON_ROL_SELECT,
  formatearAutorConRol,
} from '../../shared/content/selects.js';
import {
  INCLUDE_HASHTAGS,
  resolverHashtags,
  filtroPorHashtag,
  nombresDeHashtags,
} from '../../shared/hashtags/hashtags.service.js';
import {
  condicionTexto,
  aplicarBusquedaPorPalabras,
} from '../../shared/search/busqueda.helper.js';
import { notificarReportesCerrados } from '../../shared/moderation/reports.notifications.js';
import { avisarComentario } from '../../shared/notifications/notificarComentario.js';
import { notificarVarios } from '../../shared/notifications/notifications.service.js';
import {
  excluirReportados,
  idsEnCuarentena,
  marcarCuarentena,
} from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// En las listas el contenido viaja recortado (hasta 20 hilos x 10000 caracteres
// pesarían demasiado); el detalle lo trae completo.
const EXTRACTO_MAX = 300;

const INCLUDE_HILO = {
  autor: { select: AUTOR_CON_ROL_SELECT },
  // carreras del ramo: el chip de carrera en las listas de toda la facultad
  ramo: {
    select: {
      id: true,
      nombre: true,
      semestre: true,
      ramo_carrera: {
        select: { carrera_id: true, carrera: { select: { codigo: true } } },
      },
    },
  },
  hashtags: INCLUDE_HASHTAGS,
};
// ────────────────────────────────────────────────────────────────────────────────────────
// Único lugar donde se arma el hilo para un usuario (lista, detalle, guardados, edición).
async function formatearHilos(hilos, usuario_id, { extracto = false } = {}) {
  const ids = hilos.map((h) => h.id);
  const { mapVotos, setGuardados, mapComentarios, mapArchivos } =
    await obtenerEnriquecimiento('hilo', ids, usuario_id);

  return hilos.map((h) =>
    formatearHilo(h, {
      extracto,
      comentarios: mapComentarios.get(h.id) ?? 0,
      archivos: mapArchivos.get(h.id) ?? [],
      mi_voto: mapVotos.get(h.id) ?? null,
      esta_guardado: setGuardados.has(h.id),
    }),
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
// ids de hilos cuyo título o contenido (la descripción, en Markdown) contiene
// el texto, sin mayúsculas ni tildes. Los adjuntos del foro son solo imágenes:
// su nombre de archivo no se busca.
// Con `carrera_id`, solo hilos de ramos de esa carrera: así el IN (...) que
// arma aplicarBusqueda no trae ids de toda la facultad. Sin él (alcance
// facultad o guardados), busca en todos.
async function idsPorBusquedaTexto(texto, carrera_id = null) {
  const coincide = condicionTexto(['h.titulo', 'h.contenido'], texto);
  const filas = carrera_id
    ? await prisma.$queryRaw`
        SELECT h.id
        FROM "hilos" h
        WHERE ${coincide}
          AND EXISTS (
            SELECT 1 FROM "ramos_carreras" rc
            WHERE rc.ramo_id = h.ramo_id AND rc.carrera_id = ${carrera_id}
          )`
    : await prisma.$queryRaw`
        SELECT h.id
        FROM "hilos" h
        WHERE ${coincide}`;
  return filas.map((f) => f.id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarHilos({
  ramo_id,
  hashtag,
  busqueda,
  estado,
  orden = 'recientes',
  pagina = 1,
  limite = 20,
  usuario_id,
  rol,
  carrera_id,
  alcance = 'carrera',
}) {
  const facultad = alcance === 'facultad';
  if (!carrera_id && !facultad) {
    return { hilos: [], total: 0 };
  }

  const where = facultad
    ? {}
    : { ramo: { ramo_carrera: { some: { carrera_id } } } };
  if (ramo_id) where.ramo_id = ramo_id;
  if (hashtag) where.hashtags = filtroPorHashtag(hashtag);
  // resuelto = tiene respuesta aceptada (formatearHilo usa el mismo criterio)
  if (estado === 'resueltos') where.respuesta_aceptada_id = { not: null };
  if (estado === 'sin_resolver') where.respuesta_aceptada_id = null;

  // lo que este usuario reportó no le aparece (los demás lo siguen viendo)
  const cuarentena = await excluirReportados(where, usuario_id, 'hilo', {
    incluirCuarentena: esStaff(rol),
  });

  // barra de búsqueda: cada palabra, en el texto o como comienzo de un
  // hashtag (con # solo hashtag). En AND: no pisa el filtro ?hashtag=.
  const hayResultados = await aplicarBusquedaPorPalabras(
    where,
    busqueda,
    (texto) => idsPorBusquedaTexto(texto, facultad ? null : carrera_id),
  );
  if (!hayResultados) {
    return { hilos: [], total: 0, pagina, paginas: 0 };
  }

  // `id` como último criterio: orden total y estable entre páginas
  const orderBy =
    orden === 'populares'
      ? [{ votos_neto: 'desc' }, { creado_en: 'desc' }, { id: 'desc' }]
      : [{ creado_en: 'desc' }, { id: 'desc' }];

  const [hilos, total] = await Promise.all([
    prisma.hilo.findMany({
      where,
      orderBy,
      skip: (pagina - 1) * limite,
      take: limite,
      include: INCLUDE_HILO,
    }),
    prisma.hilo.count({ where }),
  ]);

  return {
    hilos: marcarCuarentena(
      await formatearHilos(hilos, usuario_id, { extracto: true }),
      cuarentena,
    ),
    total,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerHilo(id, usuario_id) {
  const hilo = await prisma.hilo.findUnique({
    where: { id },
    include: INCLUDE_HILO,
  });
  if (!hilo) throw new NotFoundError('Hilo');

  return armarDetalle(hilo, usuario_id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Detalle = hilo completo + su respuesta aceptada (con respuestas precargadas) o null.
async function armarDetalle(hilo, usuario_id) {
  const [formateado] = await formatearHilos([hilo], usuario_id);
  const respuesta_aceptada = hilo.respuesta_aceptada_id
    ? await obtenerComentarioConArbol(hilo.respuesta_aceptada_id, usuario_id)
    : null;
  return { ...formateado, respuesta_aceptada };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearHilo({
  autor_id,
  carrera_id,
  rol_base,
  ramo_id,
  titulo,
  contenido,
  hashtags = [],
  archivos = [],
}) {
  await exigirRamoDeSuCarrera(ramo_id, { carrera_id, rol_base });

  // todo lo que puede fallar por datos inválidos, antes de abrir la transacción
  const hashtagsCreate = await resolverHashtags(hashtags);
  const datosArchivos = archivos.map(datosArchivo);

  const { hilo, archivosCreados } = await prisma.$transaction(async (tx) => {
    const hilo = await tx.hilo.create({
      data: {
        autor_id,
        ramo_id,
        titulo,
        contenido: contenido ?? null,
        hashtags: { create: hashtagsCreate },
      },
      include: INCLUDE_HILO,
    });

    const archivosCreados = [];
    for (const data of datosArchivos) {
      archivosCreados.push(
        await tx.archivo.create({
          data: { tipo_contenido: 'hilo', contenido_id: hilo.id, ...data },
        }),
      );
    }
    return { hilo, archivosCreados };
  });

  return {
    ...formatearHilo(hilo, { archivos: archivosCreados }),
    respuesta_aceptada: null,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizarHilo(id, { usuario_id, carrera_id, rol_base }, datos) {
  const hilo = await prisma.hilo.findUnique({ where: { id } });
  if (!hilo) throw new NotFoundError('Hilo');

  // solo el autor edita (moderar es borrar, no reescribir)
  if (hilo.autor_id !== usuario_id) {
    throw new ForbiddenError('Solo el autor puede editar este hilo');
  }

  const { ramo_id, titulo, contenido, hashtags } = datos;

  // mover de ramo sigue la misma regla que publicar (crearHilo)
  if (ramo_id && ramo_id !== hilo.ramo_id) {
    await exigirRamoDeSuCarrera(
      ramo_id,
      { carrera_id, rol_base },
      'No puedes mover este hilo a un ramo de otra carrera',
    );
  }

  const hashtagsCreate = hashtags ? await resolverHashtags(hashtags) : null;

  const actualizado = await prisma.hilo.update({
    where: { id },
    data: {
      editado_en: new Date(),
      ...(ramo_id && { ramo_id }),
      ...(titulo && { titulo }),
      ...(contenido !== undefined && { contenido }),
      ...(hashtagsCreate && {
        hashtags: { deleteMany: {}, create: hashtagsCreate },
      }),
    },
    include: INCLUDE_HILO,
  });

  return armarDetalle(actualizado, usuario_id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarHilo(id, usuario_id, rol, { respuesta = null } = {}) {
  const hilo = await prisma.hilo.findUnique({ where: { id } });
  if (!hilo) throw new NotFoundError('Hilo');

  if (hilo.autor_id !== usuario_id && !esStaff(rol)) {
    throw new ForbiddenError('No tienes permiso para eliminar este hilo');
  }

  const { archivos, reportes_a_notificar } = await prisma.$transaction(
    async (tx) => {
      const resultado = await eliminarContenido(tx, 'hilo', id, {
        por_moderacion: esStaff(rol),
        revisor_id: usuario_id,
        respuesta,
      });
      await tx.hilo.delete({ where: { id } }); // HiloHashtag cae por cascade
      return resultado;
    },
  );

  // después del commit: ni el correo ni el disco pueden revertir el borrado
  notificarReportesCerrados(reportes_a_notificar);
  await borrarArchivosFisicos(archivos);

  logger.info('Hilo eliminado', { hilo_id: id, eliminado_por: usuario_id });
}
// ────────────────────────────────────────────────────────────────────────────────────────
const TIPO_AVISO_ACEPTADA = 'respuesta_aceptada';

// El aviso de respuesta aceptada refleja el estado actual del hilo: se borra el
// anterior (a quien sea) antes de crear uno nuevo, y también al desmarcar.
async function borrarAvisoAceptada(tx, hilo_id) {
  await tx.notificacion.deleteMany({
    where: {
      tipo: TIPO_AVISO_ACEPTADA,
      enlace: { startsWith: `/foro-por-ramos/${hilo_id}?` },
    },
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Aviso a quienes guardaron el hilo. Usa el mismo tipo y enlace que el del autor
// de la respuesta: borrarAvisoAceptada (y el borrado del comentario) se llevan
// los dos. No les llega a quienes reportaron el hilo o la respuesta, ni a nadie
// si alguno está en cuarentena. Se llama después del commit y no lanza: si el
// aviso falla, la respuesta queda aceptada igual.
async function avisarAGuardados({
  hilo_id,
  comentario_id,
  titulo,
  autor_id,
  autor_respuesta_id,
}) {
  try {
    const [hilosOcultos, comentariosOcultos] = await Promise.all([
      idsEnCuarentena('hilo'),
      idsEnCuarentena('comentario'),
    ]);
    if (
      hilosOcultos.includes(hilo_id) ||
      comentariosOcultos.includes(comentario_id)
    ) {
      return;
    }

    const [guardados, reportes] = await Promise.all([
      prisma.guardado.findMany({
        where: {
          tipo_contenido: 'hilo',
          contenido_id: hilo_id,
          usuario: { esta_activo: true, anonimizado_en: null },
        },
        select: { usuario_id: true },
      }),
      prisma.reporte.findMany({
        where: {
          OR: [
            { tipo_contenido: 'hilo', contenido_id: hilo_id },
            { tipo_contenido: 'comentario', contenido_id: comentario_id },
          ],
        },
        select: { reportado_por: true },
      }),
    ]);
    // el autor de la respuesta ya recibe su propio aviso
    const excluidos = new Set([
      autor_respuesta_id,
      ...reportes.map((r) => r.reportado_por),
    ]);

    await notificarVarios({
      usuarioIds: guardados
        .map((g) => g.usuario_id)
        .filter((id) => !excluidos.has(id)),
      actorId: autor_id,
      tipo: TIPO_AVISO_ACEPTADA,
      titulo: 'Un hilo que guardaste tiene respuesta aceptada',
      mensaje: `En el hilo «${titulo}».`,
      enlace: `/foro-por-ramos/${hilo_id}?comentario=${comentario_id}`,
    });
  } catch (error) {
    logger.error('No se pudo avisar a quienes guardaron el hilo', {
      hilo_id,
      error: error.message,
    });
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Solo el autor del hilo acepta o desmarca (ni el superadmin, igual que la política
// de que staff solo elimina). Aceptar otra respuesta reemplaza la anterior.
async function aceptarRespuesta(hilo_id, comentario_id, usuario_id) {
  const aviso = await prisma.$transaction(async (tx) => {
    const hilo = await tx.hilo.findUnique({
      where: { id: hilo_id },
      select: {
        id: true,
        autor_id: true,
        titulo: true,
        respuesta_aceptada_id: true,
      },
    });
    if (!hilo) throw new NotFoundError('Hilo');
    if (hilo.autor_id !== usuario_id) {
      throw new ForbiddenError(
        'Solo el autor del hilo puede aceptar una respuesta',
      );
    }

    // ORDEN DE LOCKS: comentario -> hilo. Es el mismo que usa el borrado de
    // comentarios (B1: actualiza el comentario y luego el hilo). Invertirlo
    // provocaría deadlocks. El bloqueo también garantiza que lo siguiente se lea
    // después de que termine un borrado concurrente del mismo comentario.
    await bloquearContenido('comentario', comentario_id, tx); // 404 si no existe
    const comentario = await tx.comentario.findUnique({
      where: { id: comentario_id },
    });

    if (
      comentario.tipo_contenido !== 'hilo' ||
      comentario.contenido_id !== hilo_id
    ) {
      throw new BadRequestError('El comentario no pertenece a este hilo');
    }
    if (comentario.padre_id !== null) {
      throw new BadRequestError(
        'Solo se puede aceptar una respuesta directa al hilo, no una sub-respuesta',
      );
    }
    if (comentario.eliminado) {
      throw new BadRequestError('No puedes aceptar un comentario eliminado');
    }

    // aceptar tu propia respuesta se permite (no hay reputación en juego).
    // El update es idempotente: sin `if` no se decide con un valor leído antes del lock.
    await tx.hilo.update({
      where: { id: hilo_id },
      data: { respuesta_aceptada_id: comentario_id },
    });

    // aviso al autor de la respuesta (no si el autor del hilo acepta la suya)
    await borrarAvisoAceptada(tx, hilo_id);
    if (comentario.autor_id !== usuario_id) {
      await tx.notificacion.create({
        data: {
          usuario_id: comentario.autor_id,
          tipo: TIPO_AVISO_ACEPTADA,
          titulo: 'Tu respuesta fue marcada como aceptada',
          mensaje: `En el hilo «${hilo.titulo}».`,
          enlace: `/foro-por-ramos/${hilo_id}?comentario=${comentario_id}`,
        },
      });
    }

    return { titulo: hilo.titulo, autor_respuesta_id: comentario.autor_id };
  });

  await avisarAGuardados({
    hilo_id,
    comentario_id,
    autor_id: usuario_id,
    ...aviso,
  });

  return { respuesta_aceptada_id: comentario_id, resuelto: true };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function desmarcarRespuestaAceptada(hilo_id, usuario_id) {
  const hilo = await prisma.hilo.findUnique({
    where: { id: hilo_id },
    select: { autor_id: true },
  });
  if (!hilo) throw new NotFoundError('Hilo');
  if (hilo.autor_id !== usuario_id) {
    throw new ForbiddenError(
      'Solo el autor del hilo puede desmarcar la respuesta aceptada',
    );
  }

  // idempotente: desmarcar un hilo sin respuesta aceptada no es un error
  await prisma.$transaction(async (tx) => {
    await tx.hilo.update({
      where: { id: hilo_id },
      data: { respuesta_aceptada_id: null },
    });
    await borrarAvisoAceptada(tx, hilo_id);
  });
  return { respuesta_aceptada_id: null, resuelto: false };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function hidratarHilosGuardados(ids, usuario_id) {
  const hilos = await prisma.hilo.findMany({
    where: { id: { in: ids } },
    include: INCLUDE_HILO,
  });

  // se respeta el orden de `ids` y se omiten los hilos que ya no existen
  const mapHilos = new Map(hilos.map((h) => [h.id, h]));
  const ordenados = ids.map((id) => mapHilos.get(id)).filter(Boolean);

  return formatearHilos(ordenados, usuario_id, { extracto: true });
}
// ────────────────────────────────────────────────────────────────────────────────────────
function recortar(texto, max) {
  const caracteres = [...texto]; // por caracteres, no por unidades UTF-16 (emojis)
  return caracteres.length > max
    ? { texto: caracteres.slice(0, max).join(''), truncado: true }
    : { texto, truncado: false };
}

function formatearHilo(
  hilo,
  {
    extracto = false,
    comentarios = 0,
    archivos = [],
    mi_voto = null,
    esta_guardado = false,
  } = {},
) {
  const { texto, truncado } =
    extracto && hilo.contenido
      ? recortar(hilo.contenido, EXTRACTO_MAX)
      : { texto: hilo.contenido, truncado: false };

  return {
    id: hilo.id,
    tipo_contenido: 'hilo',
    titulo: hilo.titulo,
    contenido: texto,
    contenido_truncado: truncado,
    votos_neto: hilo.votos_neto,
    mi_voto,
    esta_guardado,
    respuesta_aceptada_id: hilo.respuesta_aceptada_id,
    resuelto: hilo.respuesta_aceptada_id !== null,
    creado_en: hilo.creado_en,
    editado_en: hilo.editado_en,
    autor: formatearAutorConRol(hilo.autor),
    ramo: {
      id: hilo.ramo.id,
      nombre: hilo.ramo.nombre,
      semestre: hilo.ramo.semestre,
      carreras: hilo.ramo.ramo_carrera?.map((rc) => rc.carrera.codigo) ?? [],
      // para el selector de ramo al editar (personal institucional)
      carrera_ids: hilo.ramo.ramo_carrera?.map((rc) => rc.carrera_id) ?? [],
    },
    hashtags: nombresDeHashtags(hilo.hashtags),
    archivos: archivos.map(formatearArchivo),
    comentarios_count: comentarios,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
registrarHidratadorGuardados('hilo', hidratarHilosGuardados);

// Guardados: búsqueda (mismas reglas que el listado) y carrera (la del ramo;
// un ramo compartido pertenece a todas sus carreras, igual que en el listado)
registrarFiltroGuardados('hilo', async (ids, { busqueda, carrera_id }) => {
  const where = { id: { in: ids } };
  if (carrera_id) where.ramo = { ramo_carrera: { some: { carrera_id } } };
  if (!(await aplicarBusquedaPorPalabras(where, busqueda, idsPorBusquedaTexto))) {
    return [];
  }
  const filas = await prisma.hilo.findMany({ where, select: { id: true } });
  return filas.map((f) => f.id);
});

// Panel derecho: tags populares (30 días) y top colaboradores
registrarEstadisticas('hilo', {
  modelo: prisma.hilo,
  whereCarrera: (carrera_id) => ({
    ramo: { ramo_carrera: { some: { carrera_id } } },
  }),
  hashtags: { modelo: prisma.hiloHashtag, relacion: 'hilo' },
  diasTags: 30,
  topColaboradores: true,
});

// Avisos por campana de comentarios: al autor del hilo y, si es una
// respuesta, al autor del comentario respondido (avisarComentario nunca avisa
// a quien comenta ni duplica el aviso). Mismo patrón que el marketplace.
registrarOyenteInteraccion(
  'hilo',
  async ({ clase, usuario_id, contenido_id, comentario_id, padre_id }) => {
    if (clase !== 'comentario' || !comentario_id) return;
    try {
      const hilo = await prisma.hilo.findUnique({
        where: { id: contenido_id },
        select: { titulo: true, autor_id: true },
      });
      if (!hilo) return;
      await avisarComentario({
        actorId: usuario_id,
        comentarioId: comentario_id,
        padreId: padre_id,
        duenoId: hilo.autor_id,
        nombreContenido: hilo.titulo,
        ruta: `/foro-por-ramos/${contenido_id}`,
        dueno: {
          tipo: 'hilo_respuesta',
          titulo: 'Nueva respuesta en tu hilo',
          verbo: 'respondió en',
        },
        // mismo tipo que el marketplace: mismo ícono y texto en toda la plataforma
        respuesta: {
          tipo: 'respuesta_recibida',
          titulo: 'Respondieron tu comentario',
          verbo: 'respondió tu comentario en',
        },
      });
    } catch (error) {
      logger.warn('No se pudo notificar el comentario de un hilo', {
        error: error.message,
      });
    }
  },
);

// la pantalla de reportes elimina por moderación a través del registry
registrarEliminadorModeracion('hilo', (id, usuario, respuesta) =>
  eliminarHilo(id, usuario.id, usuario.rol, { respuesta }),
);

// Si se elimina el comentario aceptado (por su autor o por moderación), el hilo deja
// de estar "resuelto". Corre dentro de la transacción del borrado (ver B1).
registrarAlEliminarComentario('hilo', async (tx, comentario) => {
  await tx.hilo.updateMany({
    where: {
      id: comentario.contenido_id,
      respuesta_aceptada_id: comentario.id,
    },
    data: { respuesta_aceptada_id: null },
  });
});
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  listarHilos,
  obtenerHilo,
  crearHilo,
  actualizarHilo,
  eliminarHilo,
  aceptarRespuesta,
  desmarcarRespuestaAceptada,
};
