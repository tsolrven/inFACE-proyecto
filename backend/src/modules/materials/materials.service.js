import { prisma } from '../../config/configDb.js';
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from '../../errors/appError.js';
import logger from '../../lib/logger.js';
import { MIME_MAP } from './fileType.helper.js';
import {
  borrarArchivosFisicos,
  formatearArchivo,
  datosArchivo,
} from '../../shared/files/files.service.js';
import { eliminarContenido } from '../../shared/content/contentCleanup.js';
import {
  bloquearContenido,
  registrarHidratadorGuardados,
  registrarFiltroGuardados,
  registrarEstadisticas,
  registrarOyenteInteraccion,
  registrarEliminadorModeracion,
  registrarAlQuitarArchivo,
} from '../../shared/content/contentRegistry.js';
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
  restringirIds,
  aplicarBusquedaPorPalabras,
} from '../../shared/search/busqueda.helper.js';
import { notificarReportesCerrados } from '../../shared/moderation/reports.notifications.js';
import { avisarComentario } from '../../shared/notifications/notificarComentario.js';
import {
  excluirReportados,
  marcarCuarentena,
} from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// host github.com o un subdominio (gist.github.com), sin distinguir mayúsculas;
// anclado para que "github.com.evil.com" o "notgithub.com" no coincidan.
// Debe ser el mismo criterio que esLinkGithub en frontend/.../utils/fileMeta.js
const REGEX_LINK_GITHUB = String.raw`^https?://([^/?#@]*@)?([a-z0-9-]+\.)*github\.com(:[0-9]+)?([/?#]|$)`;

// ids de apuntes que cumplen el filtro por tipo; null = filtro desconocido
async function idsPorTipoArchivo(tipo_archivo) {
  if (MIME_MAP[tipo_archivo]) {
    const archivos = await prisma.archivo.findMany({
      where: {
        tipo_contenido: 'apunte',
        OR: MIME_MAP[tipo_archivo].map((prefix) => ({
          tipo_mime: { startsWith: prefix },
        })),
      },
      select: { contenido_id: true },
      distinct: ['contenido_id'],
    });
    return archivos.map((a) => a.contenido_id);
  }

  if (tipo_archivo === 'snippet') {
    // al menos un carácter que no sea espacio (cubre filas antiguas con '')
    const filas = await prisma.$queryRaw`
      SELECT id FROM "apuntes"
      WHERE codigo_snippet ~ '[^[:space:]]'`;
    return filas.map((f) => f.id);
  }

  if (tipo_archivo === 'github') {
    const filas = await prisma.$queryRaw`
      SELECT id FROM "apuntes"
      WHERE EXISTS (
        SELECT 1 FROM unnest(links) AS l(url)
        WHERE l.url ~* ${REGEX_LINK_GITHUB}
      )`;
    return filas.map((f) => f.id);
  }

  // enlaces que no son de GitHub (los de GitHub tienen su propio filtro)
  if (tipo_archivo === 'link') {
    const filas = await prisma.$queryRaw`
      SELECT id FROM "apuntes"
      WHERE EXISTS (
        SELECT 1 FROM unnest(links) AS l(url)
        WHERE l.url !~* ${REGEX_LINK_GITHUB}
      )`;
    return filas.map((f) => f.id);
  }
  
  return null;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// ids de apuntes cuyo título, descripción, fuente o nombre de algún archivo adjunto
// contiene el texto (sin mayúsculas ni tildes). El snippet y los links no se
// buscan a propósito.
// Con `carrera_id`, solo apuntes de ramos de esa carrera: así el IN (...) que
// arma aplicarBusqueda no trae ids de toda la facultad. Sin él (alcance
// facultad o guardados), busca en todos.
async function idsPorBusquedaTexto(texto, carrera_id = null) {
  const enTexto = condicionTexto(
    ['a.titulo', 'a.descripcion', 'a.fuente'],
    texto,
  );
  const enArchivo = condicionTexto(['ar.nombre_archivo'], texto);

  const filas = carrera_id
    ? await prisma.$queryRaw`
        SELECT a.id
        FROM "apuntes" a
        WHERE (
            ${enTexto}
            OR EXISTS (
              SELECT 1 FROM "archivos" ar
              WHERE ar.tipo_contenido = 'apunte'
                AND ar.contenido_id = a.id
                AND ${enArchivo}
            )
          )
          AND EXISTS (
            SELECT 1 FROM "ramos_carreras" rc
            WHERE rc.ramo_id = a.ramo_id AND rc.carrera_id = ${carrera_id}
          )`
    : await prisma.$queryRaw`
        SELECT a.id
        FROM "apuntes" a
        WHERE ${enTexto}
        UNION
        SELECT ar.contenido_id AS id
        FROM "archivos" ar
        WHERE ar.tipo_contenido = 'apunte'
          AND ${enArchivo}`;
  return filas.map((f) => f.id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
// relaciones que siempre se piden junto con un apunte
const INCLUDE_APUNTE = {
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
const MENSAJE_SIN_CONTENIDO =
  'El material debe incluir al menos un archivo, un link o un snippet de código';

// Invariante: un material siempre tiene al menos un archivo, un link o un snippet.
function tieneContenido({ cantidadArchivos, links, codigo_snippet }) {
  return (
    cantidadArchivos > 0 || (links?.length ?? 0) > 0 || !!codigo_snippet?.trim()
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Único lugar donde se arma el apunte "completo" para un usuario
// (feed, detalle, guardados y edición pasan todos por acá).
async function formatearApuntes(apuntes, usuario_id) {
  const ids = apuntes.map((a) => a.id);
  const { mapVotos, setGuardados, mapComentarios, mapArchivos } =
    await obtenerEnriquecimiento('apunte', ids, usuario_id);

  return apuntes.map((a) =>
    formatearApunte(a, {
      comentarios: mapComentarios.get(a.id) ?? 0,
      archivos: mapArchivos.get(a.id) ?? [],
      mi_voto: mapVotos.get(a.id) ?? null,
      esta_guardado: setGuardados.has(a.id),
    }),
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarApuntes({
  ramo_id,
  categoria,
  tipo_archivo,
  hashtag,
  busqueda,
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
    return { apuntes: [], total: 0 };
  }

  const where = facultad
    ? {}
    : { ramo: { ramo_carrera: { some: { carrera_id } } } };
  if (ramo_id) where.ramo_id = ramo_id;
  if (categoria) where.categoria = categoria;
  if (hashtag) {
    where.hashtags = filtroPorHashtag(hashtag);
  }

  // lo que este usuario reportó no le aparece (los demás lo siguen viendo)
  const cuarentena = await excluirReportados(where, usuario_id, 'apunte', {
    incluirCuarentena: esStaff(rol),
  });
  
  if (tipo_archivo) {
    const idsConEseTipo = await idsPorTipoArchivo(tipo_archivo);
    if (idsConEseTipo !== null) {
      if (idsConEseTipo.length === 0) {
        return { apuntes: [], total: 0 };
      }
      restringirIds(where, idsConEseTipo);
    }
  }

  // barra de búsqueda: cada palabra, en el texto o como comienzo de un
  // hashtag (con # solo hashtag). En AND: no pisa ?hashtag= ni tipo_archivo.
  const hayResultados = await aplicarBusquedaPorPalabras(
    where,
    busqueda,
    (texto) => idsPorBusquedaTexto(texto, facultad ? null : carrera_id),
  );
  if (!hayResultados) {
    return { apuntes: [], total: 0 };
  }

  // `id` como último criterio: garantiza un orden total y estable entre páginas
  const orderBy =
    orden === 'populares'
      ? [{ votos_neto: 'desc' }, { creado_en: 'desc' }, { id: 'desc' }]
      : [{ creado_en: 'desc' }, { id: 'desc' }];

  const [apuntes, total] = await Promise.all([
    prisma.apunte.findMany({
      where,
      orderBy,
      skip: (pagina - 1) * limite,
      take: limite,
      include: INCLUDE_APUNTE,
    }),
    prisma.apunte.count({ where }),
  ]);

  return {
    apuntes: marcarCuarentena(
      await formatearApuntes(apuntes, usuario_id),
      cuarentena,
    ),
    total,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerApunte(id, usuario_id) {
  const apunte = await prisma.apunte.findUnique({
    where: { id },
    include: INCLUDE_APUNTE,
  });
  if (!apunte) throw new NotFoundError('Apunte');

  const [formateado] = await formatearApuntes([apunte], usuario_id);
  return formateado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearApunte({
  autor_id,
  carrera_id,
  rol_base,
  ramo_id,
  categoria,
  titulo,
  descripcion,
  fuente,
  links = [],
  codigo_snippet,
  lenguaje_snippet,
  hashtags = [],
  archivos = [],
}) {
  if (
    !tieneContenido({
      cantidadArchivos: archivos.length,
      links,
      codigo_snippet,
    })
  ) {
    throw new BadRequestError(MENSAJE_SIN_CONTENIDO);
  }

  await exigirRamoDeSuCarrera(ramo_id, { carrera_id, rol_base });

  // todo lo que puede fallar por datos inválidos, antes de abrir la transacción
  const hashtagsCreate = await resolverHashtags(hashtags);
  const datosArchivos = archivos.map(datosArchivo);

  const { apunte, archivosCreados } = await prisma.$transaction(async (tx) => {
    const apunte = await tx.apunte.create({
      data: {
        autor_id,
        ramo_id,
        categoria,
        titulo,
        descripcion,
        fuente,
        links,
        codigo_snippet,
        lenguaje_snippet: codigo_snippet ? lenguaje_snippet : null,
        hashtags: { create: hashtagsCreate },
      },
      include: INCLUDE_APUNTE,
    });

    const archivosCreados = [];
    for (const data of datosArchivos) {
      archivosCreados.push(
        await tx.archivo.create({
          data: { tipo_contenido: 'apunte', contenido_id: apunte.id, ...data },
        }),
      );
    }
    return { apunte, archivosCreados };
  });

  return formatearApunte(apunte, { archivos: archivosCreados });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizarApunte(id, { usuario_id, carrera_id, rol_base }, datos) {
  const apunte = await prisma.apunte.findUnique({ where: { id } });
  if (!apunte) throw new NotFoundError('Apunte');

  if (apunte.autor_id !== usuario_id) {
    throw new ForbiddenError('Solo el autor puede editar este apunte');
  }
  const {
    ramo_id,
    categoria,
    titulo,
    descripcion,
    fuente,
    links,
    codigo_snippet,
    lenguaje_snippet,
    hashtags,
  } = datos;

  // mover de ramo sigue la misma regla que publicar (crearApunte)
  if (ramo_id && ramo_id !== apunte.ramo_id) {
    await exigirRamoDeSuCarrera(
      ramo_id,
      { carrera_id, rol_base },
      'No puedes mover este material a un ramo de otra carrera',
    );
  }

  // lo que puede fallar por datos inválidos, antes de abrir la transacción
  const hashtagsCreate = hashtags ? await resolverHashtags(hashtags) : null;

  const apunteActualizado = await prisma.$transaction(async (tx) => {
    // bloquea el apunte: serializa contra DELETE /archivos/:id y otros PATCH
    await bloquearContenido('apunte', id, tx);

    // el invariante solo se revisa si este PATCH toca links o snippet; se lee
    // el estado vigente porque pudo cambiar entre la primera lectura y el bloqueo
    if (links !== undefined || codigo_snippet !== undefined) {
      const vigente = await tx.apunte.findUnique({
        where: { id },
        select: { links: true, codigo_snippet: true },
      });
      const cantidadArchivos = await tx.archivo.count({
        where: { tipo_contenido: 'apunte', contenido_id: id },
      });
      const final = {
        cantidadArchivos,
        links: links !== undefined ? links : vigente.links,
        codigo_snippet:
          codigo_snippet !== undefined
            ? codigo_snippet
            : vigente.codigo_snippet,
      };
      if (!tieneContenido(final)) {
        throw new BadRequestError(MENSAJE_SIN_CONTENIDO);
      }
    }

    return tx.apunte.update({
      where: { id },
      data: {
        editado_en: new Date(),
        ...(ramo_id && { ramo_id }),
        ...(categoria && { categoria }),
        ...(titulo && { titulo }),
        ...(descripcion !== undefined && { descripcion }),
        ...(fuente !== undefined && { fuente }),
        ...(links !== undefined && { links }),
        ...(codigo_snippet !== undefined && {
          codigo_snippet,
          lenguaje_snippet: codigo_snippet ? lenguaje_snippet : null,
        }),
        ...(hashtags && {
          hashtags: { deleteMany: {}, create: hashtagsCreate },
        }),
      },
      include: INCLUDE_APUNTE,
    });
  });

  const [apunteFormateado] = await formatearApuntes(
    [apunteActualizado],
    usuario_id,
  );
  return apunteFormateado;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarApunte(id, usuario_id, rol, { respuesta = null } = {}) {
  const apunte = await prisma.apunte.findUnique({ where: { id } });
  if (!apunte) throw new NotFoundError('Apunte');

  if (apunte.autor_id !== usuario_id && !esStaff(rol)) {
    throw new ForbiddenError('No tienes permiso para eliminar este apunte');
  }

  const { archivos, reportes_a_notificar } = await prisma.$transaction(
    async (tx) => {
      const resultado = await eliminarContenido(tx, 'apunte', id, {
        por_moderacion: esStaff(rol),
        revisor_id: usuario_id,
        respuesta,
      });
      await tx.apunte.delete({ where: { id } });
      return resultado;
    },
  );

  // después del commit: ni el correo ni el disco pueden revertir el borrado
  notificarReportesCerrados(reportes_a_notificar);
  await borrarArchivosFisicos(archivos);

  logger.info('Apunte eliminado', { apunte_id: id, eliminado_por: usuario_id });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function hidratarApuntesGuardados(ids, usuario_id) {
  const apuntes = await prisma.apunte.findMany({
    where: { id: { in: ids } },
    include: INCLUDE_APUNTE,
  });

  // se respeta el orden de `ids` (el guardado más reciente primero) y se omiten
  // los apuntes que ya no existen
  const mapApuntes = new Map(apuntes.map((a) => [a.id, a]));
  const ordenados = ids.map((id) => mapApuntes.get(id)).filter(Boolean);

  return formatearApuntes(ordenados, usuario_id);
}
// ────────────────────────────────────────────────────────────────────────────────────────
function formatearApunte(
  apunte,
  {
    comentarios = 0,
    archivos = [],
    mi_voto = null,
    esta_guardado = false,
  } = {},
) {
  return {
    id: apunte.id,
    tipo_contenido: 'apunte',
    titulo: apunte.titulo,
    descripcion: apunte.descripcion,
    categoria: apunte.categoria,
    fuente: apunte.fuente,
    votos_neto: apunte.votos_neto,
    mi_voto,
    esta_guardado,
    links: apunte.links ?? [],
    codigo_snippet: apunte.codigo_snippet,
    lenguaje_snippet: apunte.lenguaje_snippet,
    creado_en: apunte.creado_en,
    editado_en: apunte.editado_en,
    autor: formatearAutorConRol(apunte.autor),
    ramo: {
      id: apunte.ramo.id,
      nombre: apunte.ramo.nombre,
      semestre: apunte.ramo.semestre,
      carreras: apunte.ramo.ramo_carrera?.map((rc) => rc.carrera.codigo) ?? [],
      // ids de esas carreras: el docente (sin carrera propia) edita el ramo
      // eligiendo entre los de la carrera del material
      carrera_ids: apunte.ramo.ramo_carrera?.map((rc) => rc.carrera_id) ?? [],
    },
    hashtags: nombresDeHashtags(apunte.hashtags),
    archivos: archivos.map(formatearArchivo),
    comentarios_count: comentarios,
    descargas: archivos.reduce(
      (acc, a) => acc + (a.contador_descargas ?? 0),
      0,
    ),
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
registrarHidratadorGuardados('apunte', hidratarApuntesGuardados);
// ────────────────────────────────────────────────────────────────────────────────────────
// Guardados: búsqueda (mismas reglas que el listado) y carrera (la del ramo;
// un ramo compartido pertenece a todas sus carreras, igual que en el listado)
registrarFiltroGuardados('apunte', async (ids, { busqueda, carrera_id }) => {
  const where = { id: { in: ids } };
  if (carrera_id) where.ramo = { ramo_carrera: { some: { carrera_id } } };
  if (!(await aplicarBusquedaPorPalabras(where, busqueda, idsPorBusquedaTexto))) {
    return [];
  }
  const filas = await prisma.apunte.findMany({ where, select: { id: true } });
  return filas.map((f) => f.id);
});

// Panel derecho: tags populares (30 días) y top colaboradores
registrarEstadisticas('apunte', {
  modelo: prisma.apunte,
  whereCarrera: (carrera_id) => ({
    ramo: { ramo_carrera: { some: { carrera_id } } },
  }),
  hashtags: { modelo: prisma.apunteHashtag, relacion: 'apunte' },
  diasTags: 30,
  topColaboradores: true,
});

// Avisos por campana de comentarios (ver el oyente de 'hilo' en el foro)
registrarOyenteInteraccion(
  'apunte',
  async ({ clase, usuario_id, contenido_id, comentario_id, padre_id }) => {
    if (clase !== 'comentario' || !comentario_id) return;
    try {
      const apunte = await prisma.apunte.findUnique({
        where: { id: contenido_id },
        select: { titulo: true, autor_id: true },
      });
      if (!apunte) return;
      await avisarComentario({
        actorId: usuario_id,
        comentarioId: comentario_id,
        padreId: padre_id,
        duenoId: apunte.autor_id,
        nombreContenido: apunte.titulo,
        ruta: `/repositorio-materiales/${contenido_id}`,
        dueno: {
          tipo: 'apunte_comentario',
          titulo: 'Nuevo comentario en tu material',
          verbo: 'comentó',
        },
        respuesta: {
          tipo: 'respuesta_recibida',
          titulo: 'Respondieron tu comentario',
          verbo: 'respondió tu comentario en',
        },
      });
    } catch (error) {
      logger.warn('No se pudo notificar el comentario de un material', {
        error: error.message,
      });
    }
  },
);
// ────────────────────────────────────────────────────────────────────────────────────────
// Quitar un archivo no puede dejar el material vacío. Corre dentro de la
// transacción de eliminarArchivo, con el apunte ya bloqueado.
registrarAlQuitarArchivo('apunte', async (tx, archivo) => {
  const apunte = await tx.apunte.findUnique({
    where: { id: archivo.contenido_id },
    select: { links: true, codigo_snippet: true },
  });
  const otrosArchivos = await tx.archivo.count({
    where: {
      tipo_contenido: 'apunte',
      contenido_id: archivo.contenido_id,
      id: { not: archivo.id },
    },
  });
  if (!tieneContenido({ cantidadArchivos: otrosArchivos, ...apunte })) {
    throw new BadRequestError(
      'No puedes quitar el único contenido del material: agrega antes un link, un snippet u otro archivo',
    );
  }
});
// ────────────────────────────────────────────────────────────────────────────────────────
// la pantalla de reportes elimina por moderación a través del registry
registrarEliminadorModeracion('apunte', (id, usuario, respuesta) =>
  eliminarApunte(id, usuario.id, usuario.rol, { respuesta }),
);
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  listarApuntes,
  obtenerApunte,
  crearApunte,
  actualizarApunte,
  eliminarApunte,
};