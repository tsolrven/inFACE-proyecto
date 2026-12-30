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
  registrarPermisoAdjuntos,
  bloquearContenido,
  registrarEliminadorModeracion,
} from '../../shared/content/contentRegistry.js';
import { obtenerEnriquecimiento } from '../../shared/content/contentEnrichment.js';
import {
  esStaff,
  puedePublicarAnuncioEn,
} from '../../shared/auth/permissions.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';
import {
  cargoVigente,
  hoyEnChile,
  TIPOS_CARGO,
} from '../../shared/auth/cargos.js';
import { recortar } from '../../shared/content/extracto.js';
import {
  INCLUDE_HASHTAGS,
  resolverHashtags,
  filtroPorHashtag,
  nombresDeHashtags,
} from '../../shared/hashtags/hashtags.service.js';
import {
  condicionTexto,
  aplicarBusquedaPorPalabras,
  restringirWhere,
} from '../../shared/search/busqueda.helper.js';
import { notificarReportesCerrados } from '../../shared/moderation/reports.notifications.js';
import { avisarComentario } from '../../shared/notifications/notificarComentario.js';
import { notificarVarios } from '../../shared/notifications/notifications.service.js';
import { excluirReportados } from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// destacados por carrera (fila tipo "Community highlights")
const MAX_DESTACADOS = 5;

// Un destacado vence al terminar el día `destacado_hasta` (calendario de Chile,
// como los cargos). Sin cron: se evalúa al consultar. Vencido, el anuncio se
// trata en todas partes como no fijado, aunque conserve su fijado_en.
const filtroDestacado = () => ({
  fijado_en: { not: null },
  OR: [{ destacado_hasta: null }, { destacado_hasta: { gte: hoyEnChile() } }],
});

const filtroNoDestacado = () => ({
  OR: [{ fijado_en: null }, { destacado_hasta: { lt: hoyEnChile() } }],
});

function esDestacado({ fijado_en, destacado_hasta }) {
  return !!fijado_en && (!destacado_hasta || destacado_hasta >= hoyEnChile());
}

// En las listas el contenido viaja recortado; el detalle lo trae completo.
const EXTRACTO_MAX = 300;

// La insignia del autor (CEE, Tutor) es Anuncio.cargo_autor: el cargo con que
// se publicó, guardado al crear (no el vigente hoy).
const INCLUDE_ANUNCIO = {
  autor: { select: AUTOR_PUBLICO_SELECT },
  carrera: { select: { id: true, nombre: true, codigo: true } },
  flair: { select: { id: true, nombre: true, color: true } },
  hashtags: INCLUDE_HASHTAGS,
};
// ────────────────────────────────────────────────────────────────────────────────────────
// Único lugar donde se arma el anuncio para un usuario (lista, detalle, guardados, edición).
async function formatearAnuncios(
  anuncios,
  usuario_id,
  { extracto = false } = {},
) {
  const ids = anuncios.map((a) => a.id);
  const { mapVotos, setGuardados, mapComentarios, mapArchivos } =
    await obtenerEnriquecimiento('anuncio', ids, usuario_id);

  return anuncios.map((a) =>
    formatearAnuncio(a, {
      extracto,
      comentarios: mapComentarios.get(a.id) ?? 0,
      archivos: mapArchivos.get(a.id) ?? [],
      mi_voto: mapVotos.get(a.id) ?? null,
      esta_guardado: setGuardados.has(a.id),
    }),
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
// ids de anuncios cuyo título, contenido (la descripción, en Markdown) o nombre
// de algún archivo adjunto contiene el texto, sin mayúsculas ni tildes.
// El flair no se busca a propósito: ya existe su filtro.
// Con `carrera_id`, solo anuncios de esa carrera: así el IN (...) que arma
// aplicarBusqueda no trae ids de toda la facultad. Sin él (guardados), todos.
async function idsPorBusquedaTexto(texto, carrera_id = null) {
  const enTexto = condicionTexto(['a.titulo', 'a.contenido'], texto);
  const enArchivo = condicionTexto(['ar.nombre_archivo'], texto);

  const filas = carrera_id
    ? await prisma.$queryRaw`
        SELECT a.id
        FROM "anuncios" a
        WHERE a.carrera_id = ${carrera_id}
          AND (
            ${enTexto}
            OR EXISTS (
              SELECT 1 FROM "archivos" ar
              WHERE ar.tipo_contenido = 'anuncio'
                AND ar.contenido_id = a.id
                AND ${enArchivo}
            )
          )`
    : await prisma.$queryRaw`
        SELECT a.id
        FROM "anuncios" a
        WHERE ${enTexto}
        UNION
        SELECT ar.contenido_id AS id
        FROM "archivos" ar
        WHERE ar.tipo_contenido = 'anuncio'
          AND ${enArchivo}`;
  return filas.map((f) => f.id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cualquier usuario con sesión ve los anuncios de cualquier carrera; por defecto
// el controlador pasa la suya. alcance 'facultad': todas (búsqueda global).
async function listarAnuncios({
  carrera_id,
  flair_id,
  cargo,
  hashtag,
  busqueda,
  orden = 'recientes',
  sin_fijado = false,
  pagina = 1,
  limite = 20,
  usuario_id,
  alcance = 'carrera',
}) {
  const facultad = alcance === 'facultad';
  if (!carrera_id && !facultad) {
    return { anuncios: [], total: 0, pagina, paginas: 0 };
  }

  const where = facultad ? {} : { carrera_id };
  if (flair_id) where.flair_id = flair_id;
  if (cargo) where.cargo_autor = cargo;
  if (hashtag) where.hashtags = filtroPorHashtag(hashtag);
  if (sin_fijado) restringirWhere(where, filtroNoDestacado());

  // lo que este usuario reportó no le aparece (los demás lo siguen viendo)
  await excluirReportados(where, usuario_id, 'anuncio');

  // barra de búsqueda: cada palabra, en el texto o como comienzo de un
  // hashtag (con # solo hashtag). En AND: no pisa el filtro ?hashtag=.
  const hayResultados = await aplicarBusquedaPorPalabras(
    where,
    busqueda,
    (texto) => idsPorBusquedaTexto(texto, facultad ? null : carrera_id),
  );
  if (!hayResultados) {
    return { anuncios: [], total: 0 };
  }

  // `id` como último criterio: orden total y estable entre páginas
  const orderBy =
    orden === 'populares'
      ? [{ votos_neto: 'desc' }, { creado_en: 'desc' }, { id: 'desc' }]
      : [{ creado_en: 'desc' }, { id: 'desc' }];

  const [anuncios, total] = await Promise.all([
    prisma.anuncio.findMany({
      where,
      orderBy,
      skip: (pagina - 1) * limite,
      take: limite,
      include: INCLUDE_ANUNCIO,
    }),
    prisma.anuncio.count({ where }),
  ]);

  return {
    anuncios: await formatearAnuncios(anuncios, usuario_id, { extracto: true }),
    total,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerAnuncio(id, usuario_id) {
  const anuncio = await prisma.anuncio.findUnique({
    where: { id },
    include: INCLUDE_ANUNCIO,
  });
  if (!anuncio) throw new NotFoundError('Anuncio');

  const [formateado] = await formatearAnuncios([anuncio], usuario_id);
  return formateado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Un flair solo se puede usar en anuncios de su misma carrera.
async function exigirFlairDeLaCarrera(flair_id, carrera_id) {
  const flair = await prisma.flair.findUnique({
    where: { id: flair_id },
    select: { carrera_id: true },
  });
  if (!flair) throw new NotFoundError('Flair');
  if (flair.carrera_id !== carrera_id) {
    throw new BadRequestError('El flair no pertenece a la carrera del anuncio');
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Editar: solo el autor, mientras siga pudiendo publicar en la carrera del
// anuncio (sin cargo vigente ya no edita). El superadmin no edita.
function puedeEditarAnuncio(usuario, anuncio) {
  return (
    anuncio.autor_id === usuario.id &&
    puedePublicarAnuncioEn(usuario, anuncio.carrera_id)
  );
}

// Eliminar: el autor siempre, aunque ya no tenga el cargo, o el superadmin
// (moderación).
function puedeEliminarAnuncio(usuario, anuncio) {
  return esStaff(usuario.rol) || anuncio.autor_id === usuario.id;
}

// Fijar o desfijar: cualquier cargo vigente de ESA carrera (no solo el autor:
// el destacado es de la carrera). El superadmin no: modera eliminando.
function puedeFijarAnuncio(usuario, anuncio) {
  return puedePublicarAnuncioEn(usuario, anuncio.carrera_id);
}

// Los destacados de una carrera: el último fijado primero
async function obtenerAnunciosFijados(carrera_id, usuario_id) {
  if (!carrera_id) return [];
  const where = { carrera_id, ...filtroDestacado() };
  await excluirReportados(where, usuario_id, 'anuncio');
  const anuncios = await prisma.anuncio.findMany({
    where,
    orderBy: [{ fijado_en: 'desc' }, { id: 'desc' }],
    take: MAX_DESTACADOS,
    include: INCLUDE_ANUNCIO,
  });
  return formatearAnuncios(anuncios, usuario_id, { extracto: true });
}

// destacado_hasta ('AAAA-MM-DD' o null): último día como destacado. Fijar uno
// que ya lo está solo cambia su fecha.
async function fijarAnuncio(id, usuario, { fijado, destacado_hasta = null }) {
  const hasta =
    fijado && destacado_hasta ? new Date(`${destacado_hasta}T00:00:00Z`) : null;
  if (hasta && hasta < hoyEnChile()) {
    throw new BadRequestError('La fecha del destacado no puede ser pasada');
  }

  const anuncio = await prisma.anuncio.findUnique({
    where: { id },
    select: { carrera_id: true },
  });
  if (!anuncio) throw new NotFoundError('Anuncio');

  if (!puedeFijarAnuncio(usuario, anuncio)) {
    throw new ForbiddenError(
      'No tienes permiso para fijar anuncios en esta carrera',
    );
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    // bloqueo por CARRERA: dos cargos fijando a la vez no superan el cupo
    // (se libera solo al terminar la transacción)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${anuncio.carrera_id}))`;
    await bloquearContenido('anuncio', id, tx);

    const actual = await tx.anuncio.findUnique({
      where: { id },
      select: { fijado_en: true, destacado_hasta: true },
    });
    const yaDestacado = esDestacado(actual);

    if (fijado && !yaDestacado) {
      const cantidad = await tx.anuncio.count({
        where: { carrera_id: anuncio.carrera_id, ...filtroDestacado() },
      });
      if (cantidad >= MAX_DESTACADOS) {
        throw new BadRequestError(
          `Ya hay ${MAX_DESTACADOS} destacados: quita uno primero`,
        );
      }
    }

    return tx.anuncio.update({
      where: { id },
      // cambiar la fecha de uno vigente no lo mueve al primer lugar; volver a
      // fijar uno vencido sí
      data: {
        fijado_en: fijado
          ? yaDestacado
            ? actual.fijado_en
            : new Date()
          : null,
        destacado_hasta: hasta,
      },
      include: INCLUDE_ANUNCIO,
    });
  });

  const [formateado] = await formatearAnuncios([actualizado], usuario.id);
  return formateado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Archivos del anuncio (los consulta files.service): subir y eliminar archivos
// sueltos es editar, así que solo el autor con permiso. El superadmin elimina
// la publicación entera, y con ella sus archivos.
registrarPermisoAdjuntos('anuncio', async (usuario, anuncio_id) => {
  const anuncio = await prisma.anuncio.findUnique({
    where: { id: anuncio_id },
    select: { autor_id: true, carrera_id: true },
  });
  if (!anuncio) throw new NotFoundError('Anuncio');

  return puedeEditarAnuncio(usuario, anuncio);
});

// la pantalla de reportes elimina por moderación a través del registry
registrarEliminadorModeracion('anuncio', (id, usuario, respuesta) =>
  eliminarAnuncio(id, usuario, { respuesta }),
);
// ────────────────────────────────────────────────────────────────────────────────────────
// Aviso por campana al publicar. Por su tipo y su enlace se encuentran para
// borrarlos cuando se elimina el anuncio (borrarAvisosDeAnuncio).
const TIPO_AVISO_ANUNCIO = 'anuncio_nuevo';
const enlaceAnuncio = (id) => `/anuncios-oficiales/${id}`;

// A las cuentas activas de la carrera, menos a quien publica. El personal
// institucional no recibe: no tiene carrera. Se llama después de publicar y no
// lanza: si el aviso falla, el anuncio queda publicado igual.
async function avisarACarrera(anuncio) {
  try {
    const miembros = await prisma.usuarioCarrera.findMany({
      where: {
        carrera_id: anuncio.carrera_id,
        usuario: { esta_activo: true, anonimizado_en: null },
      },
      select: { usuario_id: true },
    });
    await notificarVarios({
      usuarioIds: miembros.map((m) => m.usuario_id),
      actorId: anuncio.autor_id,
      tipo: TIPO_AVISO_ANUNCIO,
      titulo:
        anuncio.cargo_autor === TIPOS_CARGO.CEE
          ? 'Nuevo anuncio del CEE'
          : 'Nuevo anuncio de un tutor',
      mensaje: `«${anuncio.titulo}»`,
      enlace: enlaceAnuncio(anuncio.id),
    });
  } catch (error) {
    logger.error('No se pudo avisar a la carrera del anuncio', {
      anuncio_id: anuncio.id,
      error: error.message,
    });
  }
}

async function borrarAvisosDeAnuncio(tx, id) {
  await tx.notificacion.deleteMany({
    where: { tipo: TIPO_AVISO_ANUNCIO, enlace: enlaceAnuncio(id) },
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearAnuncio({
  usuario,
  titulo,
  contenido,
  flair_id,
  hashtags = [],
  avisar_carrera = true,
  archivos = [],
}) {
  // la carrera es siempre la del usuario: no viaja en el body
  const destino = usuario.carrera_id;
  if (!destino) throw new BadRequestError('No tienes una carrera asignada');
  if (!puedePublicarAnuncioEn(usuario, destino)) {
    throw new ForbiddenError(
      'No tienes permiso para publicar anuncios en esta carrera',
    );
  }

  const carrera = await prisma.carrera.findUnique({
    where: { id: destino },
    select: { id: true },
  });
  if (!carrera) throw new NotFoundError('Carrera');
  if (flair_id) await exigirFlairDeLaCarrera(flair_id, destino);

  // cargo con que se publica (insignia y filtro). Si tiene ambos en la
  // carrera, CEE. Existe: puedePublicarAnuncioEn lo exigió arriba.
  const cargo_autor = (
    cargoVigente(usuario, { tipo: TIPOS_CARGO.CEE, carrera_id: destino }) ??
    cargoVigente(usuario, { carrera_id: destino })
  ).tipo;

  // todo lo que puede fallar por datos inválidos, antes de abrir la transacción
  const hashtagsCreate = await resolverHashtags(hashtags);
  const datosArchivos = archivos.map(datosArchivo);

  const { anuncio, archivosCreados } = await prisma.$transaction(async (tx) => {
    const anuncio = await tx.anuncio.create({
      data: {
        autor_id: usuario.id,
        carrera_id: destino,
        flair_id: flair_id ?? null,
        cargo_autor,
        titulo,
        contenido: contenido ?? null,
        hashtags: { create: hashtagsCreate },
      },
      include: INCLUDE_ANUNCIO,
    });

    const archivosCreados = [];
    for (const data of datosArchivos) {
      archivosCreados.push(
        await tx.archivo.create({
          data: {
            tipo_contenido: 'anuncio',
            contenido_id: anuncio.id,
            ...data,
          },
        }),
      );
    }
    return { anuncio, archivosCreados };
  });

  if (avisar_carrera) await avisarACarrera(anuncio);

  return formatearAnuncio(anuncio, { archivos: archivosCreados });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizarAnuncio(id, usuario, datos) {
  const anuncio = await prisma.anuncio.findUnique({
    where: { id },
    select: { autor_id: true, carrera_id: true },
  });
  if (!anuncio) throw new NotFoundError('Anuncio');

  if (!puedeEditarAnuncio(usuario, anuncio)) {
    throw new ForbiddenError('No tienes permiso para editar este anuncio');
  }

  const { titulo, contenido, flair_id, hashtags } = datos;
  if (flair_id) await exigirFlairDeLaCarrera(flair_id, anuncio.carrera_id);
  const hashtagsCreate = hashtags ? await resolverHashtags(hashtags) : null;

  const actualizado = await prisma.$transaction(async (tx) => {
    // si lo eliminan justo ahora, se espera y responde 404 en vez de un 500
    await bloquearContenido('anuncio', id, tx);

    return tx.anuncio.update({
      where: { id },
      data: {
        editado_en: new Date(),
        ...(titulo && { titulo }),
        ...(contenido !== undefined && { contenido }),
        ...(flair_id !== undefined && { flair_id }),
        ...(hashtagsCreate && {
          hashtags: { deleteMany: {}, create: hashtagsCreate },
        }),
      },
      include: INCLUDE_ANUNCIO,
    });
  });

  const [formateado] = await formatearAnuncios([actualizado], usuario.id);
  return formateado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarAnuncio(id, usuario, { respuesta = null } = {}) {
  const anuncio = await prisma.anuncio.findUnique({
    where: { id },
    select: { autor_id: true, carrera_id: true },
  });
  if (!anuncio) throw new NotFoundError('Anuncio');

  if (!puedeEliminarAnuncio(usuario, anuncio)) {
    throw new ForbiddenError('No tienes permiso para eliminar este anuncio');
  }

  const { archivos, reportes_a_notificar } = await prisma.$transaction(
    async (tx) => {
      // el bloqueo va primero. Solo evita carreras con comentarios nuevos cuando
      // crearComentario también bloquee el contenido (parte B6b)
      await bloquearContenido('anuncio', id, tx);

      const resultado = await eliminarContenido(tx, 'anuncio', id, {
        por_moderacion: esStaff(usuario.rol),
        revisor_id: usuario.id,
        respuesta,
      });
      await borrarAvisosDeAnuncio(tx, id);
      await tx.anuncio.delete({ where: { id } }); // AnuncioHashtag cae por cascade
      return resultado;
    },
  );

  // después del commit: ni el correo ni el disco pueden revertir el borrado
  notificarReportesCerrados(reportes_a_notificar);
  await borrarArchivosFisicos(archivos);

  logger.info('Anuncio eliminado', {
    anuncio_id: id,
    eliminado_por: usuario.id,
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function hidratarAnunciosGuardados(ids, usuario_id) {
  const anuncios = await prisma.anuncio.findMany({
    where: { id: { in: ids } },
    include: INCLUDE_ANUNCIO,
  });

  // se respeta el orden de `ids` y se omiten los anuncios que ya no existen
  const mapAnuncios = new Map(anuncios.map((a) => [a.id, a]));
  const ordenados = ids.map((id) => mapAnuncios.get(id)).filter(Boolean);

  return formatearAnuncios(ordenados, usuario_id, { extracto: true });
}
// ────────────────────────────────────────────────────────────────────────────────────────
function formatearAnuncio(
  anuncio,
  {
    extracto = false,
    comentarios = 0,
    archivos = [],
    mi_voto = null,
    esta_guardado = false,
  } = {},
) {
  const { texto, truncado } =
    extracto && anuncio.contenido
      ? recortar(anuncio.contenido, EXTRACTO_MAX)
      : { texto: anuncio.contenido, truncado: false };

  const destacado = esDestacado(anuncio);

  return {
    id: anuncio.id,
    tipo_contenido: 'anuncio',
    titulo: anuncio.titulo,
    contenido: texto,
    contenido_truncado: truncado,
    votos_neto: anuncio.votos_neto,
    mi_voto,
    esta_guardado,
    creado_en: anuncio.creado_en,
    editado_en: anuncio.editado_en,
    // null si el destacado ya venció
    fijado_en: destacado ? anuncio.fijado_en : null,
    destacado_hasta:
      (destacado && anuncio.destacado_hasta?.toISOString().slice(0, 10)) || null,
    autor: {
      id: anuncio.autor.id,
      nombre_usuario: anuncio.autor.perfil?.nombre_usuario,
      cargo: anuncio.cargo_autor,
    },
    carrera: {
      id: anuncio.carrera.id,
      nombre: anuncio.carrera.nombre,
      codigo: anuncio.carrera.codigo,
    },
    flair: anuncio.flair ?? null,
    hashtags: nombresDeHashtags(anuncio.hashtags),
    archivos: archivos.map(formatearArchivo),
    comentarios_count: comentarios,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
registrarHidratadorGuardados('anuncio', hidratarAnunciosGuardados);

// Guardados: búsqueda (mismas reglas que el listado) y carrera del anuncio
registrarFiltroGuardados('anuncio', async (ids, { busqueda, carrera_id }) => {
  const where = { id: { in: ids } };
  if (carrera_id) where.carrera_id = carrera_id;
  if (!(await aplicarBusquedaPorPalabras(where, busqueda, idsPorBusquedaTexto))) {
    return [];
  }
  const filas = await prisma.anuncio.findMany({ where, select: { id: true } });
  return filas.map((f) => f.id);
});

// Panel derecho: solo tags populares (90 días: una carrera publica pocos
// anuncios al mes). Sin top colaboradores: publican solo CEE y tutores.
registrarEstadisticas('anuncio', {
  modelo: prisma.anuncio,
  whereCarrera: (carrera_id) => ({ carrera_id }),
  hashtags: { modelo: prisma.anuncioHashtag, relacion: 'anuncio' },
  diasTags: 90,
  topColaboradores: false,
});

// Avisos por campana de comentarios (ver el oyente de 'hilo' en el foro)
registrarOyenteInteraccion(
  'anuncio',
  async ({ clase, usuario_id, contenido_id, comentario_id, padre_id }) => {
    if (clase !== 'comentario' || !comentario_id) return;
    try {
      const anuncio = await prisma.anuncio.findUnique({
        where: { id: contenido_id },
        select: { titulo: true, autor_id: true },
      });
      if (!anuncio) return;
      await avisarComentario({
        actorId: usuario_id,
        comentarioId: comentario_id,
        padreId: padre_id,
        duenoId: anuncio.autor_id,
        nombreContenido: anuncio.titulo,
        ruta: `/anuncios-oficiales/${contenido_id}`,
        dueno: {
          tipo: 'anuncio_comentario',
          titulo: 'Nuevo comentario en tu anuncio',
          verbo: 'comentó',
        },
        respuesta: {
          tipo: 'respuesta_recibida',
          titulo: 'Respondieron tu comentario',
          verbo: 'respondió tu comentario en',
        },
      });
    } catch (error) {
      logger.warn('No se pudo notificar el comentario de un anuncio', {
        error: error.message,
      });
    }
  },
);
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  listarAnuncios,
  obtenerAnuncio,
  crearAnuncio,
  actualizarAnuncio,
  eliminarAnuncio,
  obtenerAnunciosFijados,
  fijarAnuncio,
};
