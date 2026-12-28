import { prisma } from '../../config/configDb.js';
import {
  interpretarBusqueda,
  restringirIds,
} from '../../shared/search/busqueda.helper.js';
import { idsProyectosPorBusqueda } from './matchingProyecto.busqueda.js';
import logger from '../../lib/logger.js';
import { obtenerEnriquecimiento } from '../../shared/content/contentEnrichment.js';
import { eliminarContenido } from '../../shared/content/contentCleanup.js';
import { registrarEliminadorModeracion } from '../../shared/content/contentRegistry.js';
import { esStaff } from '../../shared/auth/permissions.js';
import { notificarReportesCerrados } from '../../shared/moderation/reports.notifications.js';
import {
  notificar,
  notificarVarios,
} from '../../shared/notifications/notifications.service.js';
import {
  formatearArchivo,
  borrarArchivosFisicos,
} from '../../shared/files/files.service.js';
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
} from '../../errors/appError.js';

import {
  incluirProyectoCompleto,
  calcularEstadoEfectivo,
  formatearProyecto,
  formatearProyectos,
  formatearPostulacion,
  formatearPostulaciones,
  formatearIntegrante,
  formatearIntegrantes,
  construirFiltroProyectos,
  obtenerPaginacion,
  formatearRespuestaPaginada,
  esEstadoProyectoValido,
  esModalidadProyectoValida,
  esEstadoPostulacionValido,
  calcularPorcentajeMatchPerfiles,
  formatearUsuarioSimilar,
} from './matchingProyecto.helper.js';
import { normalizarEntregables } from './matchingProyecto.validation.js';

import {
  registrarServidas,
  registrarEvento,
} from './interaccionesLog.service.js';

import {
  calcularPuntajesHibridos,
  intercalarTeamDraft,
  crearRng,
} from './recomendador.service.js';
import {
  excluirReportados,
  marcarCuarentena,
  idsOcultosPara,
} from '../../shared/moderation/reportesOcultos.js';
//──────────────────────────────────────────────────────────────────────────────
// VOTOS Y COMENTARIOS (módulo compartido: shared/votes y shared/comments)
//──────────────────────────────────────────────────────────────────────────────

//* ruta del frontend que abre el detalle del proyecto (MatchProyectos lee ?proyecto=ID)
function enlaceProyecto(proyecto_id) {
  return `/match-proyectos?proyecto=${proyecto_id}`;
}

//* si el proyecto quedó en progreso solo por cupos llenos y ahora hay un cupo libre
//* (alguien salió o fue expulsado), vuelve a abierto para recibir postulaciones
async function reabrirSiHayCupo(proyecto_id) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });
  if (
    !proyecto ||
    proyecto.estado_proyecto !== 'en_progreso' ||
    !proyecto.maximo_integrantes
  )
    return;
  const total = await prisma.integranteProyecto.count({
    where: { proyecto_id, fue_expulsado: false },
  });
  if (total + 1 < proyecto.maximo_integrantes) {
    await prisma.proyecto.update({
      where: { id: proyecto_id },
      data: { estado_proyecto: 'abierto' },
    });
  }
}

//* agrega a cada proyecto ya formateado: mi_voto y comentarios_count
//* (votos_neto ya viene en formatearProyecto). Una sola consulta por lista.
async function agregarInteracciones(proyectosFormateados, usuario_id) {
  if (proyectosFormateados.length === 0) return proyectosFormateados;
  const ids = proyectosFormateados.map((p) => p.id);
  const { mapVotos, mapComentarios } = await obtenerEnriquecimiento(
    'proyecto',
    ids,
    usuario_id,
  );
  //* ¿tiene informe final (PDF)? lo usa el aviso "añade el trabajo final"
  const conInforme = await prisma.archivo.findMany({
    where: { tipo_contenido: 'proyecto', contenido_id: { in: ids } },
    select: { contenido_id: true },
  });
  const idsConInforme = new Set(conInforme.map((a) => a.contenido_id));
  for (const p of proyectosFormateados) {
    p.mi_voto = mapVotos.get(p.id) ?? null;
    p.comentarios_count = mapComentarios.get(p.id) ?? 0;
    p.tiene_informe = idsConInforme.has(p.id);
  }
  return proyectosFormateados;
}

//──────────────────────────────────────────────────────────────────────────────
// PROYECTOS
//──────────────────────────────────────────────────────────────────────────────

async function crearProyecto({
  creador_id,
  titulo_proyecto,
  descripcion_proyecto,
  modalidad_proyecto,
  maximo_integrantes,
  fecha_inicio,
  fecha_fin,
  etiqueta_ids = [],
}) {
  logger.debug('Creando proyecto', { creador_id, titulo_proyecto });

  const proyecto = await prisma.proyecto.create({
    data: {
      creador_id,
      titulo_proyecto,
      descripcion_proyecto,
      modalidad_proyecto,
      maximo_integrantes,
      fecha_inicio: fecha_inicio ? new Date(fecha_inicio) : null,
      fecha_fin: fecha_fin ? new Date(fecha_fin) : null,
      etiquetas: {
        create: etiqueta_ids.map((id) => ({ etiqueta_id: id })),
      },
    },
    include: incluirProyectoCompleto(),
  });

  logger.info('Proyecto creado', { proyecto_id: proyecto.id });
  return formatearProyecto(proyecto);
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function obtenerProyectos({
  modalidad,
  estado,
  etiqueta_ids = [],
  etiquetas_todas = false,
  creador_id,
  integrante_id,
  busqueda,
  pagina = 1,
  limite = 10,
  usuario_id,
  rol,
}) {
  const skip = (pagina - 1) * limite;
  const hoy = new Date();

  //* el estado real de un proyecto puede diferir del guardado en la BD según sus fechas
  //* (ver calcularEstadoEfectivo), así que el filtro por estado tiene que contemplar eso
  let filtroEstado;
  if (estado === 'abierto') {
    filtroEstado = {
      estado_proyecto: 'abierto',
      OR: [{ fecha_inicio: null }, { fecha_inicio: { gt: hoy } }],
    };
  } else if (estado === 'en_progreso') {
    filtroEstado = {
      OR: [
        { estado_proyecto: 'en_progreso' },
        {
          estado_proyecto: 'abierto',
          fecha_inicio: { lte: hoy },
          OR: [{ fecha_fin: null }, { fecha_fin: { gte: hoy } }],
        },
      ],
    };
  } else if (estado === 'cerrado') {
    filtroEstado = {
      OR: [{ estado_proyecto: 'cerrado' }, { fecha_fin: { lt: hoy } }],
    };
  }

  const where = {
    ...(modalidad && { modalidad_proyecto: modalidad }),
    ...(filtroEstado || {}),
    ...(creador_id && { creador_id }),
    ...(integrante_id && {
      integrantes: {
        some: { usuario_id: integrante_id, fue_expulsado: false },
      },
    }),
    ...(etiqueta_ids.length > 0 &&
      (etiquetas_todas
        ? {
          //* cada etiqueta elegida debe estar en el proyecto (Prisma combina los AND de los filtros de estado)
          AND: etiqueta_ids.map((id) => ({
            etiquetas: { some: { etiqueta_id: id } },
          })),
        }
        : {
          etiquetas: {
            some: { etiqueta_id: { in: etiqueta_ids } },
          },
        })),
  };

  // lo que este usuario reportó no le aparece (los demás lo siguen viendo)
  const cuarentena = await excluirReportados(where, usuario_id, 'proyecto', {
    incluirCuarentena: esStaff(rol),
  });

  //* búsqueda por título, descripción, usuario o categoría (se suma al resto de filtros)
  const consulta = interpretarBusqueda(busqueda);
  if (consulta?.tipo === 'texto') {
    const ids = await idsProyectosPorBusqueda(consulta.texto);
    if (ids.length === 0) {
      return { datos: [], total: 0, pagina, total_paginas: 0 };
    }
    restringirIds(where, ids);
  }

  const [proyectos, total] = await Promise.all([
    prisma.proyecto.findMany({
      where,
      skip,
      take: limite,
      orderBy: { fecha_creacion: 'desc' },
      include: incluirProyectoCompleto(),
    }),
    prisma.proyecto.count({ where }),
  ]);

  const datos = await agregarInteracciones(
    proyectos.map(formatearProyecto),
    usuario_id,
  );

  return {
    datos: marcarCuarentena(datos, cuarentena),
    total,
    pagina,
    total_paginas: Math.ceil(total / limite),
  };
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function obtenerProyectoPorId(id, usuario_id) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id },
    include: incluirProyectoCompleto(),
  });

  if (!proyecto) throw new NotFoundError('Proyecto');

  const formateado = formatearProyecto(proyecto);
  await agregarInteracciones([formateado], usuario_id);

  //* total histórico de PERSONAS distintas que se han postulado (no de filas: alguien
  //* rechazado antes puede volver a postularse, y eso no debería contarse dos veces),
  //* separado del conteo de pendientes que ya trae `total_postulaciones` — solo se pide
  //* en el detalle, no en listados, para no sumar una consulta extra por cada tarjeta.
  const postulantesDistintos = await prisma.postulacionProyecto.findMany({
    where: { proyecto_id: id },
    select: { postulante_id: true },
    distinct: ['postulante_id'],
  });
  formateado.total_postulaciones_historico = postulantesDistintos.length;

  //* informe final (un solo PDF, se sube con /archivos/proyecto/:id)
  const informe = await prisma.archivo.findFirst({
    where: { tipo_contenido: 'proyecto', contenido_id: id },
  });
  formateado.informe = informe ? formatearArchivo(informe) : null;

  if (usuario_id) {
    const fueExpulsado = await prisma.integranteProyecto.findFirst({
      where: { proyecto_id: id, usuario_id, fue_expulsado: true },
    });
    formateado.fui_expulsado = !!fueExpulsado;
  }

  return formateado;
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function actualizarProyecto(id, usuario_id, rol, datos) {
  const proyecto = await prisma.proyecto.findUnique({ where: { id } });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id !== usuario_id)
    throw new ForbiddenError('No tienes permiso para editar este proyecto');

  const { etiqueta_ids, fecha_inicio, fecha_fin } = datos;
  // solo estos campos se pueden editar (nada de creador, votos, etc.)
  const CAMPOS_EDITABLES = [
    'titulo_proyecto',
    'descripcion_proyecto',
    'modalidad_proyecto',
    'maximo_integrantes',
    'estado_proyecto',
  ];
  const resto = Object.fromEntries(
    CAMPOS_EDITABLES.filter((c) => datos[c] !== undefined).map((c) => [
      c,
      datos[c],
    ]),
  );

  const actualizado = await prisma.proyecto.update({
    where: { id },
    data: {
      ...resto,
      ...(fecha_inicio && { fecha_inicio: new Date(fecha_inicio) }),
      ...(fecha_fin && { fecha_fin: new Date(fecha_fin) }),
      ...(etiqueta_ids && {
        etiquetas: {
          deleteMany: {},
          create: etiqueta_ids.map((id) => ({ etiqueta_id: id })),
        },
      }),
    },
    include: incluirProyectoCompleto(),
  });

  logger.info('Proyecto actualizado', { proyecto_id: id });
  return formatearProyecto(actualizado);
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function guardarEntregables(id, usuario_id, rol, datos) {
  const proyecto = await prisma.proyecto.findUnique({ where: { id } });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id !== usuario_id)
    throw new ForbiddenError('No tienes permiso para editar este proyecto');

  //* solo con el proyecto cerrado (a mano, por cupos llenos o por fecha de fin)
  const estado = calcularEstadoEfectivo(
    proyecto.estado_proyecto,
    proyecto.fecha_inicio,
    proyecto.fecha_fin,
  );
  if (estado !== 'cerrado')
    throw new BadRequestError(
      'Solo puedes agregar los entregables finales cuando el proyecto esté cerrado',
    );

  const actualizado = await prisma.proyecto.update({
    where: { id },
    data: normalizarEntregables(datos),
    include: incluirProyectoCompleto(),
  });

  const integrantes = await prisma.integranteProyecto.findMany({
    where: { proyecto_id: id, fue_expulsado: false },
    select: { usuario_id: true },
  });
  await notificarVarios({
    usuarioIds: integrantes.map((i) => i.usuario_id),
    actorId: usuario_id,
    tipo: 'entregables_actualizados',
    titulo: 'Trabajo final publicado',
    mensaje: `Se actualizó el trabajo final de «${proyecto.titulo_proyecto}»`,
    enlace: enlaceProyecto(id),
  });

  logger.info('Entregables del proyecto actualizados', { proyecto_id: id });
  return formatearProyecto(actualizado);
}

// ╰─────────────────────────────✧────────────────────────────────╮

// `respuesta`: mensaje del moderador al cerrar los reportes (pantalla de reportes)
async function eliminarProyecto(
  id,
  usuario_id,
  rol,
  { respuesta = null } = {},
) {
  const proyecto = await prisma.proyecto.findUnique({ where: { id } });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id !== usuario_id && !esStaff(rol))
    throw new ForbiddenError('No tienes permiso para eliminar este proyecto');

  //* se guarda a quién avisar antes de borrar (después ya no existen)
  const integrantesAviso = await prisma.integranteProyecto.findMany({
    where: { proyecto_id: id, fue_expulsado: false },
    select: { usuario_id: true },
  });

  //* todo en una transacción: si algo falla no queda el proyecto a medias.
  //* eliminarContenido borra comentarios, votos y reportes del proyecto
  //* (tablas polimórficas sin FK, no se borran solas).
  const { archivos, reportes_a_notificar } = await prisma.$transaction(
    async (tx) => {
      const resultado = await eliminarContenido(tx, 'proyecto', id, {
        por_moderacion: esStaff(rol),
        revisor_id: usuario_id,
        respuesta,
      });
      await tx.proyectoEtiqueta.deleteMany({ where: { proyecto_id: id } });
      await tx.postulacionProyecto.deleteMany({ where: { proyecto_id: id } });
      await tx.integranteProyecto.deleteMany({ where: { proyecto_id: id } });
      await tx.favoritoProyecto.deleteMany({ where: { proyecto_id: id } });
      await tx.descarteProyecto.deleteMany({ where: { proyecto_id: id } });
      await tx.proyecto.delete({ where: { id } });
      return resultado;
    },
  );

  //* después del commit: si el disco falla, la BD ya quedó consistente
  notificarReportesCerrados(reportes_a_notificar);
  await borrarArchivosFisicos(archivos);

  //* sin enlace: el proyecto ya no existe
  // si lo elimina un moderador, el creador ya recibe el aviso de moderación
  // (contenido_eliminado_moderacion): aquí se le excluye para no duplicarlo
  const porModeracion = esStaff(rol) && proyecto.creador_id !== usuario_id;
  await notificarVarios({
    usuarioIds: integrantesAviso
      .map((i) => i.usuario_id)
      .filter((id) => !(porModeracion && id === proyecto.creador_id)),
    actorId: usuario_id,
    tipo: 'proyecto_eliminado',
    titulo: 'Un proyecto fue eliminado',
    mensaje: `«${proyecto.titulo_proyecto}» ya no está disponible`,
  });

  logger.info('Proyecto eliminado', {
    proyecto_id: id,
    eliminado_por: usuario_id,
  });
  return { mensaje: 'Proyecto eliminado correctamente' };
}

//──────────────────────────────────────────────────────────────────────────────
// POSTULACIONES
//──────────────────────────────────────────────────────────────────────────────

async function postularProyecto({
  proyecto_id,
  postulante_id,
  mensaje_postulacion,
}) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });

  if (!proyecto) throw new NotFoundError('Proyecto');
  // estado efectivo: un proyecto cuya fecha de inicio ya pasó no recibe postulaciones
  const estadoEfectivo = calcularEstadoEfectivo(
    proyecto.estado_proyecto,
    proyecto.fecha_inicio,
    proyecto.fecha_fin,
  );
  if (estadoEfectivo !== 'abierto')
    throw new BadRequestError('El proyecto no está aceptando postulaciones');
  if (proyecto.creador_id === postulante_id)
    throw new BadRequestError('No puedes postularte a tu propio proyecto');

  //* solo bloquear si es integrante activo (no expulsado)
  const yaIntegrante = await prisma.integranteProyecto.findFirst({
    where: { proyecto_id, usuario_id: postulante_id, fue_expulsado: false },
  });
  if (yaIntegrante)
    throw new ConflictError('Ya eres integrante de este proyecto');

  //* bloquear si ya tiene una postulación pendiente o aceptada
  const yaPostulado = await prisma.postulacionProyecto.findFirst({
    where: {
      proyecto_id,
      postulante_id,
      estado_postulacion: { in: ['pendiente', 'aceptada'] },
    },
  });
  if (yaPostulado)
    throw new ConflictError(
      'Ya tienes una postulación activa en este proyecto',
    );

  //* verificar si fue expulsado anteriormente para incluir advertencia
  const fueExpulsado = await prisma.integranteProyecto.findFirst({
    where: { proyecto_id, usuario_id: postulante_id, fue_expulsado: true },
  });

  const postulacion = await prisma.postulacionProyecto.create({
    data: { proyecto_id, postulante_id, mensaje_postulacion },
    include: {
      postulante: { include: { perfil: true } },
      proyecto: { select: { titulo_proyecto: true } },
    },
  });

  await registrarEvento(postulante_id, proyecto_id, 'postulacion');

  await notificar({
    usuarioId: proyecto.creador_id,
    actorId: postulante_id,
    tipo: 'postulacion_recibida',
    titulo: 'Nueva postulación a tu proyecto',
    mensaje: `${postulacion.postulante?.perfil?.nombre_usuario ?? 'Alguien'} se postuló a «${proyecto.titulo_proyecto}»`,
    enlace: enlaceProyecto(proyecto_id),
  });

  logger.info('Nueva postulación', {
    proyecto_id,
    postulante_id,
    fue_expulsado_antes: !!fueExpulsado,
  });

  return {
    ...formatearPostulacion(postulacion),
    //* el postulante ve si fue aceptado como aviso propio
    fue_expulsado_anteriormente: !!fueExpulsado,
  };
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function obtenerPostulacionesProyecto(
  proyecto_id,
  usuario_id,
  rol,
  { soloPendientes = true } = {},
) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id !== usuario_id)
    throw new ForbiddenError('No tienes permiso para ver estas postulaciones');

  const postulaciones = await prisma.postulacionProyecto.findMany({
    where: {
      proyecto_id,
      ...(soloPendientes && { estado_postulacion: 'pendiente' }),
    },
    include: {
      postulante: {
        include: {
          perfil: true,
          usuario_carrera: { include: { carrera: true } },
        },
      },
    },
    orderBy: { fecha_postulacion: 'desc' },
  });

  //* para cada postulación verificar si el postulante fue expulsado antes
  const postulacionesConHistorial = await Promise.all(
    postulaciones.map(async (p) => {
      const fueExpulsado = await prisma.integranteProyecto.findFirst({
        where: {
          proyecto_id,
          usuario_id: p.postulante_id,
          fue_expulsado: true,
        },
      });

      return {
        ...formatearPostulacion(p),
        //* el creador ve la advertencia si el postulante fue expulsado antes
        advertencia: fueExpulsado
          ? 'Este usuario fue expulsado anteriormente de este proyecto'
          : null,
      };
    }),
  );

  return postulacionesConHistorial;
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function obtenerPostulacionesUsuario(usuario_id) {
  //* todas las postulaciones que ha hecho el usuario, en cualquier proyecto
  const postulaciones = await prisma.postulacionProyecto.findMany({
    where: { postulante_id: usuario_id },
    include: {
      proyecto: {
        include: {
          creador: {
            include: {
              perfil: true,
              usuario_carrera: { include: { carrera: true } },
            },
          },
        },
      },
    },
    orderBy: { fecha_postulacion: 'desc' },
  });

  //* una postulación "aceptada" es solo el historial: si después te expulsaron del
  //* proyecto, ya no cuenta como membresía activa (y por lo tanto no debería bloquear
  //* que puedas volver a postular a ese mismo proyecto)
  const proyectosAceptados = postulaciones
    .filter((p) => p.estado_postulacion === 'aceptada')
    .map((p) => p.proyecto_id);

  const integracionesActivas = proyectosAceptados.length
    ? await prisma.integranteProyecto.findMany({
      where: {
        usuario_id,
        proyecto_id: { in: proyectosAceptados },
        fue_expulsado: false,
      },
      select: { proyecto_id: true },
    })
    : [];
  const proyectosDondeSigoActivo = new Set(
    integracionesActivas.map((i) => i.proyecto_id),
  );

  return postulaciones.map((p) => ({
    ...formatearPostulacion(p),
    sigue_siendo_integrante:
      p.estado_postulacion === 'aceptada'
        ? proyectosDondeSigoActivo.has(p.proyecto_id)
        : undefined,
  }));
}

// ╰─────────────────────────────✧────────────────────────────────╮

// ╰─────────────────────────────✧────────────────────────────────╮

async function responderPostulacion(postulacion_id, usuario_id, rol, estado) {
  const postulacion = await prisma.postulacionProyecto.findUnique({
    where: { id: postulacion_id },
    include: {
      proyecto: true,
      postulante: { include: { perfil: true } },
    },
  });

  if (!postulacion) throw new NotFoundError('Postulación');
  if (postulacion.proyecto.creador_id !== usuario_id)
    throw new ForbiddenError(
      'No tienes permiso para responder esta postulación',
    );
  if (postulacion.estado_postulacion !== 'pendiente')
    throw new BadRequestError('Esta postulación ya fue respondida');

  if (estado === 'aceptada') {
    //* al aceptar: crear integrante y marcar la postulación como aceptada (se conserva el historial;
    //* antes se borraba, lo que hacía imposible que le apareciera al postulante que fue aceptado)
    await prisma.integranteProyecto.create({
      data: {
        proyecto_id: postulacion.proyecto_id,
        usuario_id: postulacion.postulante_id,
        fue_expulsado: false,
      },
    });

    await prisma.postulacionProyecto.update({
      where: { id: postulacion_id },
      data: { estado_postulacion: 'aceptada' },
    });

    if (postulacion.proyecto.maximo_integrantes) {
      const totalIntegrantes = await prisma.integranteProyecto.count({
        where: { proyecto_id: postulacion.proyecto_id, fue_expulsado: false },
      });

      if (totalIntegrantes + 1 >= postulacion.proyecto.maximo_integrantes) {
        await prisma.proyecto.update({
          where: { id: postulacion.proyecto_id },
          data: { estado_proyecto: 'en_progreso' },
        });
        logger.info('Proyecto cerrado por máximo de integrantes', {
          proyecto_id: postulacion.proyecto_id,
        });
      }
    }

    await notificar({
      usuarioId: postulacion.postulante_id,
      actorId: usuario_id,
      tipo: 'postulacion_aceptada',
      titulo: '¡Te aceptaron en un proyecto!',
      mensaje: `Ya eres integrante de «${postulacion.proyecto.titulo_proyecto}»`,
      enlace: enlaceProyecto(postulacion.proyecto_id),
    });

    //* constancia para quien aceptó (sin actorId a propósito: sí debe llegarle a él)
    await notificar({
      usuarioId: usuario_id,
      tipo: 'postulacion_aceptada_creador',
      titulo: 'Aceptaste una postulación',
      mensaje: `${postulacion.postulante?.perfil?.nombre_usuario ?? 'Un usuario'} ahora es integrante de «${postulacion.proyecto.titulo_proyecto}»`,
      enlace: enlaceProyecto(postulacion.proyecto_id),
    });

    logger.info('Postulación aceptada e integrante agregado', {
      postulacion_id,
      proyecto_id: postulacion.proyecto_id,
    });
    return {
      mensaje:
        'Postulación aceptada, el usuario es ahora integrante del proyecto',
    };
  }

  //* al rechazar: solo cambiar estado, queda visible para el creador
  const actualizada = await prisma.postulacionProyecto.update({
    where: { id: postulacion_id },
    data: { estado_postulacion: 'rechazada' },
  });

  await notificar({
    usuarioId: postulacion.postulante_id,
    actorId: usuario_id,
    tipo: 'postulacion_rechazada',
    titulo: 'Tu postulación no fue aceptada',
    mensaje: `Tu postulación a «${postulacion.proyecto.titulo_proyecto}» fue rechazada`,
    enlace: enlaceProyecto(postulacion.proyecto_id),
  });

  logger.info('Postulación rechazada', { postulacion_id });
  return formatearPostulacion(actualizada);
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function eliminarPostulacion(postulacion_id, usuario_id) {
  //* el postulante retira o "quita de su lista" cualquiera de sus propias postulaciones
  //* (pendiente = retirar la postulación activa; aceptada/rechazada = solo limpiar el historial,
  //* no afecta su membresía si ya es integrante, esa vive en otra tabla)
  const postulacion = await prisma.postulacionProyecto.findUnique({
    where: { id: postulacion_id },
  });

  if (!postulacion) throw new NotFoundError('Postulación');
  if (postulacion.postulante_id !== usuario_id)
    throw new ForbiddenError(
      'No puedes eliminar una postulación que no es tuya',
    );

  await prisma.postulacionProyecto.delete({ where: { id: postulacion_id } });

  logger.info('Postulación eliminada por el postulante', {
    postulacion_id,
    usuario_id,
    estado_previo: postulacion.estado_postulacion,
  });
  return { mensaje: 'Postulación eliminada correctamente' };
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function eliminarPostulacionRechazada(postulacion_id, usuario_id, rol) {
  //* el creador limpia postulaciones ya resueltas (aceptadas o rechazadas) de su historial;
  //* esto NO afecta la membresía del usuario si fue aceptado (esa vive en otra tabla), y
  //* tampoco afecta lo que el propio postulante ve en "Mis postulaciones"
  const postulacion = await prisma.postulacionProyecto.findUnique({
    where: { id: postulacion_id },
    include: { proyecto: true },
  });

  if (!postulacion) throw new NotFoundError('Postulación');
  if (postulacion.proyecto.creador_id !== usuario_id)
    throw new ForbiddenError(
      'No tienes permiso para eliminar esta postulación',
    );
  if (postulacion.estado_postulacion === 'pendiente')
    throw new BadRequestError(
      'No puedes eliminar una postulación pendiente: acéptala o recházala primero',
    );

  await prisma.postulacionProyecto.delete({ where: { id: postulacion_id } });

  logger.info('Postulación resuelta eliminada por el creador', {
    postulacion_id,
    usuario_id,
    estado_previo: postulacion.estado_postulacion,
  });
  return { mensaje: 'Postulación eliminada correctamente' };
}

//──────────────────────────────────────────────────────────────────────────────
// INTEGRANTES
//──────────────────────────────────────────────────────────────────────────────

async function obtenerIntegrantes(proyecto_id) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });
  if (!proyecto) throw new NotFoundError('Proyecto');

  //* solo mostrar integrantes activos
  const integrantes = await prisma.integranteProyecto.findMany({
    where: { proyecto_id, fue_expulsado: false },
    include: {
      usuario: {
        include: {
          perfil: true,
          usuario_carrera: { include: { carrera: true } },
        },
      },
    },
    orderBy: { fecha_union: 'asc' },
  });

  return formatearIntegrantes(integrantes);
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function expulsarIntegrante(
  proyecto_id,
  usuario_id_expulsar,
  usuario_id,
  rol,
) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id !== usuario_id)
    throw new ForbiddenError('No tienes permiso para expulsar integrantes');
  if (usuario_id_expulsar === proyecto.creador_id)
    throw new BadRequestError('No puedes expulsar al creador del proyecto');

  //* buscar solo integrantes activos
  const integrante = await prisma.integranteProyecto.findFirst({
    where: {
      proyecto_id,
      usuario_id: usuario_id_expulsar,
      fue_expulsado: false,
    },
  });
  if (!integrante)
    throw new NotFoundError(
      'El usuario no es integrante activo de este proyecto',
    );

  //* eliminar postulaciones del usuario en este proyecto
  await prisma.postulacionProyecto.deleteMany({
    where: { proyecto_id, postulante_id: usuario_id_expulsar },
  });

  //* marcar como expulsado en vez de borrar, conserva historial
  await prisma.integranteProyecto.update({
    where: { id: integrante.id },
    data: {
      fue_expulsado: true,
      fecha_expulsion: new Date(),
    },
  });

  await reabrirSiHayCupo(proyecto_id);

  await notificar({
    usuarioId: usuario_id_expulsar,
    actorId: usuario_id,
    tipo: 'integrante_expulsado',
    titulo: 'Fuiste removido de un proyecto',
    mensaje: `Ya no eres parte de «${proyecto.titulo_proyecto}»`,
    enlace: enlaceProyecto(proyecto_id),
  });

  logger.info('Integrante expulsado', { proyecto_id, usuario_id_expulsar });
  return { mensaje: 'Integrante expulsado correctamente' };
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function salirseDeProyecto(proyecto_id, usuario_id) {
  //* el integrante se va voluntariamente
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });

  if (!proyecto) throw new NotFoundError('Proyecto');
  if (proyecto.creador_id === usuario_id)
    throw new BadRequestError(
      'El creador no puede salirse del proyecto, solo eliminarlo',
    );

  const integrante = await prisma.integranteProyecto.findFirst({
    where: { proyecto_id, usuario_id, fue_expulsado: false },
  });
  if (!integrante)
    throw new NotFoundError('No eres integrante activo de este proyecto');

  //* salida voluntaria: se elimina el registro (no queda historial negativo) y también sus
  //* postulaciones en este proyecto; si no, la aceptada seguiría bloqueando volver a postular
  await prisma.$transaction([
    prisma.integranteProyecto.delete({ where: { id: integrante.id } }),
    prisma.postulacionProyecto.deleteMany({
      where: { proyecto_id, postulante_id: usuario_id },
    }),
  ]);
  await reabrirSiHayCupo(proyecto_id);

  await notificar({
    usuarioId: proyecto.creador_id,
    actorId: usuario_id,
    tipo: 'integrante_salio',
    titulo: 'Un integrante dejó tu proyecto',
    mensaje: `Alguien salió de «${proyecto.titulo_proyecto}»`,
    enlace: enlaceProyecto(proyecto_id),
  });

  logger.info('Integrante salió voluntariamente', { proyecto_id, usuario_id });
  return { mensaje: 'Saliste del proyecto correctamente' };
}

//──────────────────────────────────────────────────────────────────────────────
// FAVORITOS
//──────────────────────────────────────────────────────────────────────────────

async function toggleFavorito(usuario_id, proyecto_id) {
  const existe = await prisma.favoritoProyecto.findUnique({
    where: { usuario_id_proyecto_id: { usuario_id, proyecto_id } },
  });

  if (existe) {
    await prisma.favoritoProyecto.delete({
      where: { usuario_id_proyecto_id: { usuario_id, proyecto_id } },
    });
    await registrarEvento(usuario_id, proyecto_id, 'favorito_quitado');
    return { guardado: false, mensaje: 'Proyecto eliminado de favoritos' };
  }

  await prisma.favoritoProyecto.create({ data: { usuario_id, proyecto_id } });
  await registrarEvento(usuario_id, proyecto_id, 'favorito');
  return { guardado: true, mensaje: 'Proyecto guardado en favoritos' };
}

// ╰─────────────────────────────✧────────────────────────────────╮

async function obtenerFavoritos(usuario_id) {
  const favoritos = await prisma.favoritoProyecto.findMany({
    where: { usuario_id },
    include: { proyecto: { include: incluirProyectoCompleto() } },
    orderBy: { fecha_creacion: 'desc' },
  });

  // un favorito que después reportó no se le muestra (el favorito no se borra)
  const ocultos = new Set(await idsOcultosPara(usuario_id, 'proyecto'));
  return agregarInteracciones(
    favoritos
      .filter((f) => !ocultos.has(f.proyecto_id))
      .map((f) => formatearProyecto(f.proyecto)),
    usuario_id,
  );
}

//──────────────────────────────────────────────────────────────────────────────
// DESCARTES ("no me interesa" en Descubrir — no debe volver a mostrarse)
//──────────────────────────────────────────────────────────────────────────────

async function descartarProyecto(usuario_id, proyecto_id) {
  const proyecto = await prisma.proyecto.findUnique({
    where: { id: proyecto_id },
  });
  if (!proyecto) throw new NotFoundError('Proyecto');

  //* idempotente: si ya estaba descartado no lanza error, solo lo confirma
  await prisma.descarteProyecto.upsert({
    where: { usuario_id_proyecto_id: { usuario_id, proyecto_id } },
    update: {},
    create: { usuario_id, proyecto_id },
  });

  //* un proyecto descartado no puede seguir siendo favorito a la vez
  await prisma.favoritoProyecto.deleteMany({
    where: { usuario_id, proyecto_id },
  });

  await registrarEvento(usuario_id, proyecto_id, 'descarte');

  logger.info('Proyecto descartado en Descubrir', { usuario_id, proyecto_id });
  return { mensaje: 'Proyecto descartado, no volverá a aparecer en Descubrir' };
}

//──────────────────────────────────────────────────────────────────────────────
// PORCETAJE DE MATCHING
//──────────────────────────────────────────────────────────────────────────────
async function obtenerProyectosRecomendados(
  usuario_id,
  { pagina = 1, limite = 20 } = {},
) {
  const intereses = await prisma.usuarioEtiqueta.findMany({
    where: { usuario_id },
    select: { etiqueta_id: true },
  });
  const etiquetasUsuarioIds = intereses.map((i) => i.etiqueta_id);

  const [
    postulacionesActivas,
    integraciones,
    descartes,
    favoritos,
    votados,
    reportados,
  ] = await Promise.all([
    prisma.postulacionProyecto.findMany({
      where: {
        postulante_id: usuario_id,
        estado_postulacion: { in: ['pendiente', 'aceptada'] },
      },
      select: { proyecto_id: true },
    }),
    prisma.integranteProyecto.findMany({
      where: { usuario_id, fue_expulsado: false },
      select: { proyecto_id: true },
    }),
    prisma.descarteProyecto.findMany({
      where: { usuario_id },
      select: { proyecto_id: true },
    }),
    //* si ya se marcó "me interesa" (favorito), tampoco debe seguir apareciendo en el mazo
    prisma.favoritoProyecto.findMany({
      where: { usuario_id },
      select: { proyecto_id: true },
    }),
    //* "me gusta" en Descubrir (o cualquier voto, a favor o en contra, en otro lugar):
    //* ya se pronunció sobre este proyecto, no se le vuelve a mostrar en el mazo
    prisma.voto.findMany({
      where: { usuario_id, tipo_contenido: 'proyecto' },
      select: { contenido_id: true },
    }),
    //* lo que reportó, o lo que está en cuarentena, no aparece en el mazo
    idsOcultosPara(usuario_id, 'proyecto'),
  ]);

  const idsExcluidos = [
    ...postulacionesActivas.map((p) => p.proyecto_id),
    ...integraciones.map((i) => i.proyecto_id),
    ...descartes.map((d) => d.proyecto_id),
    ...favoritos.map((f) => f.proyecto_id),
    ...votados.map((v) => v.contenido_id),
    ...reportados,
    ...reportados,
  ];

  const proyectos = await prisma.proyecto.findMany({
    where: {
      estado_proyecto: 'abierto',
      creador_id: { not: usuario_id },
      ...(idsExcluidos.length > 0 && { id: { notIn: idsExcluidos } }),
    },
    include: incluirProyectoCompleto(),
    orderBy: { fecha_creacion: 'desc' },
  });

  //* se calcula el % de coincidencia de cada proyecto y se ordena de mayor a menor
  //* (el sort de JS es estable, así que ante empate se conserva el orden por más reciente)
  const formateados = formatearProyectos(proyectos, { etiquetasUsuarioIds });
  const listaEtiquetas = [...formateados].sort(
    (a, b) => b.porcentaje_match - a.porcentaje_match,
  );

  let ordenados = listaEtiquetas.map((p) => ({
    proyecto: p,
    algoritmo: 'etiquetas',
  }));
  let puntajes = new Map();
  let modelo_id = null;
  try {
    const calculo = await calcularPuntajesHibridos(
      usuario_id,
      formateados,
      etiquetasUsuarioIds,
    );
    puntajes = calculo.puntajes;
    modelo_id = calculo.modelo_id;
    //* el sort de JS es estable: ante empate se conserva el orden por más reciente
    const listaHibrida = [...formateados].sort(
      (a, b) => puntajes.get(b.id).puntaje - puntajes.get(a.id).puntaje,
    );
    const hoy = new Date().toISOString().slice(0, 10);
    ordenados = intercalarTeamDraft(
      listaEtiquetas,
      listaHibrida,
      crearRng(`${usuario_id}:${hoy}`), // mismo usuario y día => mismo orden (el mazo no "baila")
    );
  } catch (err) {
    //* el recomendador nunca debe dejar al usuario sin mazo: si algo falla, solo etiquetas
    logger.error('Falló el recomendador híbrido; se usa solo etiquetas', {
      usuario_id,
      error: err.message,
    });
  }

  const total = ordenados.length;
  const skip = (pagina - 1) * limite;
  const pagina_items = ordenados.slice(skip, skip + limite);

  await registrarServidas(
    usuario_id,
    pagina_items.map((o, i) => ({
      proyecto_id: o.proyecto.id,
      algoritmo: o.algoritmo,
      modelo_id,
      posicion: skip + i + 1,
      puntaje:
        puntajes.get(o.proyecto.id)?.puntaje ??
        o.proyecto.porcentaje_match / 100,
    })),
  );

  const datos = await agregarInteracciones(
    pagina_items.map((o) => o.proyecto),
    usuario_id,
  );

  return {
    datos,
    total,
    pagina,
    total_paginas: Math.ceil(total / limite) || 1,
    tiene_intereses: etiquetasUsuarioIds.length > 0,
  };
}

// ╰─────────────────────────────✧────────────────────────────────╮

//──────────────────────────────────────────────────────────────────────────────
// HABILIDADES EN DEMANDA (etiquetas más pedidas entre los proyectos abiertos)
//──────────────────────────────────────────────────────────────────────────────
async function obtenerHabilidadesEnDemanda(usuario_id, { limite = 8 } = {}) {
  const [conteos, intereses] = await Promise.all([
    prisma.proyectoEtiqueta.groupBy({
      by: ['etiqueta_id'],
      _count: { etiqueta_id: true },
      orderBy: { _count: { etiqueta_id: 'desc' } },
      take: limite,
    }),
    prisma.usuarioEtiqueta.findMany({
      where: { usuario_id },
      select: { etiqueta_id: true },
    }),
  ]);

  if (conteos.length === 0) return [];

  const etiquetasUsuarioIds = new Set(intereses.map((i) => i.etiqueta_id));

  const etiquetas = await prisma.etiqueta.findMany({
    where: { id: { in: conteos.map((c) => c.etiqueta_id) } },
  });
  const etiquetasPorId = new Map(etiquetas.map((e) => [e.id, e]));

  return conteos
    .map((c) => {
      const et = etiquetasPorId.get(c.etiqueta_id);
      if (!et) return null;
      return {
        id: et.id,
        nombre: et.nombre_etiqueta,
        descripcion: et.descripcion ?? null,
        total_proyectos: c._count.etiqueta_id,
        es_interes_propio: etiquetasUsuarioIds.has(et.id),
      };
    })
    .filter(Boolean);
}

//──────────────────────────────────────────────────────────────────────────────
// PERSONAS CON PERFIL SIMILAR (afinidad por intereses/etiquetas)
//──────────────────────────────────────────────────────────────────────────────
async function obtenerUsuariosSimilares(usuario_id, { limite = 6 } = {}) {
  const misIntereses = await prisma.usuarioEtiqueta.findMany({
    where: { usuario_id },
    select: { etiqueta_id: true },
  });
  const misEtiquetasIds = misIntereses.map((i) => i.etiqueta_id);

  if (misEtiquetasIds.length === 0) return [];

  //* candidatos: usuarios (distintos de mí) que tengan alguna de mis etiquetas de interés.
  //* se evita mezclar `distinct` con un filtro sobre una relación (usuario.esta_activo):
  //* esa combinación es inestable en versiones recientes de Prisma. El filtro de activos
  //* se aplica después, sobre el modelo Usuario directamente (filtro escalar, no relacional).
  const candidatos = await prisma.usuarioEtiqueta.findMany({
    where: {
      etiqueta_id: { in: misEtiquetasIds },
      usuario_id: { not: usuario_id },
    },
    select: { usuario_id: true },
    distinct: ['usuario_id'],
  });

  if (candidatos.length === 0) return [];

  const candidatoIds = candidatos.map((c) => c.usuario_id);

  const [usuarios, etiquetasCandidatos] = await Promise.all([
    prisma.usuario.findMany({
      where: { id: { in: candidatoIds }, esta_activo: true },
      include: {
        perfil: true,
        usuario_carrera: { include: { carrera: true }, take: 1 },
      },
    }),
    prisma.usuarioEtiqueta.findMany({
      where: { usuario_id: { in: candidatoIds } },
      include: { etiqueta: true },
    }),
  ]);

  const etiquetasPorUsuario = new Map();
  for (const ue of etiquetasCandidatos) {
    if (!etiquetasPorUsuario.has(ue.usuario_id))
      etiquetasPorUsuario.set(ue.usuario_id, []);
    etiquetasPorUsuario.get(ue.usuario_id).push(ue.etiqueta);
  }

  const setMisEtiquetas = new Set(misEtiquetasIds);

  const resultados = usuarios
    .filter((u) => u.perfil)
    .map((u) => {
      const etiquetasDeCandidato = etiquetasPorUsuario.get(u.id) || [];
      const compartidas = etiquetasDeCandidato.filter((e) =>
        setMisEtiquetas.has(e.id),
      );
      const porcentaje = calcularPorcentajeMatchPerfiles(
        misEtiquetasIds,
        etiquetasDeCandidato.map((e) => e.id),
      );
      return formatearUsuarioSimilar(
        u,
        compartidas.map((e) => ({
          id: e.id,
          nombre: e.nombre_etiqueta,
          descripcion: e.descripcion ?? null,
        })),
        porcentaje,
      );
    })
    .filter((u) => u.porcentaje_match > 0)
    .sort((a, b) => b.porcentaje_match - a.porcentaje_match)
    .slice(0, limite);

  return resultados;
}

// ╰─────────────────────────────✧────────────────────────────────╮
// Eliminar desde la pantalla de reportes (moderación)
registrarEliminadorModeracion('proyecto', (id, usuario, respuesta) =>
  eliminarProyecto(id, usuario.id, usuario.rol, { respuesta }),
);
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  crearProyecto,
  obtenerProyectos,
  obtenerProyectoPorId,
  actualizarProyecto,
  guardarEntregables,
  eliminarProyecto,
  postularProyecto,
  obtenerPostulacionesProyecto,
  obtenerPostulacionesUsuario,
  responderPostulacion,
  eliminarPostulacion,
  eliminarPostulacionRechazada,
  obtenerIntegrantes,
  expulsarIntegrante,
  salirseDeProyecto,
  toggleFavorito,
  obtenerFavoritos,
  obtenerProyectosRecomendados,
  descartarProyecto,
  obtenerHabilidadesEnDemanda,
  obtenerUsuariosSimilares,
};