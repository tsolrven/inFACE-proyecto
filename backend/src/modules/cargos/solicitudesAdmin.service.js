import { prisma } from '../../config/configDb.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/appError.js';
import { calcularVencimiento, hoyEnChile } from '../../shared/auth/cargos.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';
import { bloquearContenido } from '../../shared/content/contentRegistry.js';
import {
  TIPOS_ACCION_ADMIN,
  registrarAccionAdmin,
} from '../../shared/moderation/adminActions.js';
import { notificar } from '../../shared/notifications/notifications.service.js';
import { enviarCorreo } from '../../lib/email/email.service.js';
import { plantillaCargoAprobado } from '../../lib/email/cargo.plantilla.js';
import { formatearFechaCargo } from '../../shared/auth/cargosAvisos.service.js';
import { ESTADOS_SOLICITUD } from './solicitudes.constants.js';
import { obtenerSancionesVigentes } from '../../shared/moderation/sanctions.service.js';
// ────────────────────────────────────────────────────────────────────────────────────────
const DIA_MS = 24 * 60 * 60 * 1000;
const TIPO_CONTENIDO = 'solicitud_rol';
const ETIQUETA_CARGO = { cee: 'CEE', tutor: 'tutor' };
const CARRERA_SELECT = { select: { id: true, nombre: true, codigo: true } };

// Vigencia que tendría el cargo si se aprobara hoy. Sin cargo previo empieza
// hoy. Si ya hay una asignación no revocada que no ha terminado (la vigente o
// una renovación ya aprobada), empieza el día siguiente al último `hasta`, sin
// solapes. El vencimiento se calcula desde esa fecha de inicio. La usan el
// detalle (lo que ve el superadmin) y, en la parte siguiente, la aprobación:
// así lo mostrado y lo guardado no pueden divergir.
async function calcularVigencia(client, { usuario_id, tipo, carrera_id }, hoy) {
  const ultima = await client.asignacionRol.findFirst({
    where: {
      usuario_id,
      tipo,
      carrera_id,
      revocada_en: null,
      hasta: { gte: hoy },
    },
    orderBy: { hasta: 'desc' },
    select: { hasta: true },
  });
  const desde = ultima ? new Date(ultima.hasta.getTime() + DIA_MS) : hoy;
  return {
    desde,
    hasta: calcularVencimiento(tipo, desde),
    renovacion: !!ultima,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
const SOLICITANTE_SELECT = {
  id: true,
  perfil: { select: { nombre_usuario: true, nombre_completo: true } },
};

// Los superadmins sí ven quién resolvió (trazabilidad). Sin correo del
// solicitante: la moderación no lo necesita.
function formatearSolicitudAdmin(s, adminId) {
  return {
    id: s.id,
    tipo: s.tipo,
    cargo_cee: s.cargo_cee,
    carrera: s.carrera,
    mensaje: s.mensaje,
    estado: s.estado,
    creado_en: s.creado_en,
    resuelta_en: s.resuelta_en,
    motivo_rechazo: s.motivo_rechazo,
    archivos_borrados_en: s.archivos_borrados_en,
    solicitante: {
      id: s.usuario.id,
      nombre_usuario: s.usuario.perfil?.nombre_usuario ?? null,
      nombre_completo: s.usuario.perfil?.nombre_completo ?? null,
    },
    resuelta_por: s.resolutor
      ? {
        id: s.resolutor.id,
        nombre_usuario: s.resolutor.perfil?.nombre_usuario ?? null,
      }
      : null,
    // un superadmin no resuelve su propia solicitud: la pantalla oculta el panel
    es_propia: s.usuario_id === adminId,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarSolicitudesAdmin({ estado, pagina, limite, adminId }) {
  const where = estado === 'todas' ? {} : { estado };
  // pendientes: las más antiguas primero (cola de revisión); el resto, las más
  // recientes primero
  const orden =
    estado === ESTADOS_SOLICITUD.PENDIENTE
      ? [{ creado_en: 'asc' }, { id: 'asc' }]
      : [{ creado_en: 'desc' }, { id: 'asc' }];

  const [total, filas] = await Promise.all([
    prisma.solicitudRol.count({ where }),
    prisma.solicitudRol.findMany({
      where,
      orderBy: orden,
      skip: (pagina - 1) * limite,
      take: limite,
      include: {
        carrera: CARRERA_SELECT,
        usuario: { select: SOLICITANTE_SELECT },
        resolutor: { select: AUTOR_PUBLICO_SELECT },
      },
    }),
  ]);

  const conteos = filas.length
    ? await prisma.archivo.groupBy({
      by: ['contenido_id'],
      where: {
        tipo_contenido: TIPO_CONTENIDO,
        contenido_id: { in: filas.map((f) => f.id) },
      },
      _count: { _all: true },
    })
    : [];
  const respaldosDe = new Map(
    conteos.map((c) => [c.contenido_id, c._count._all]),
  );

  const solicitudes = filas.map((s) => ({
    ...formatearSolicitudAdmin(s, adminId),
    cantidad_respaldos: respaldosDe.get(s.id) ?? 0,
  }));
  return { solicitudes, total };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Quiénes tienen hoy ese cargo en esa carrera y hasta cuándo, una fila por
// persona (primero quien termina antes). `renovado_hasta`: si ya tiene aprobado
// el período siguiente. Solo informa: no limita cuántos cargos se aprueban.
async function listarCargosVigentes({ tipo, carrera_id }, hoy) {
  const filas = await prisma.asignacionRol.findMany({
    where: { tipo, carrera_id, revocada_en: null, hasta: { gte: hoy } },
    // por persona: el período vigente antes que su renovación
    orderBy: [{ hasta: 'asc' }, { id: 'asc' }],
    select: {
      desde: true,
      hasta: true,
      usuario: { select: SOLICITANTE_SELECT },
      // «presidente», «tesorero»…: está en la solicitud que lo originó
      solicitud: { select: { cargo_cee: true } },
    },
  });

  const porUsuario = new Map();
  for (const { desde, hasta, usuario, solicitud } of filas) {
    const cargo = porUsuario.get(usuario.id);
    if (cargo) {
      cargo.renovado_hasta = hasta;
    } else if (desde <= hoy) {
      porUsuario.set(usuario.id, {
        usuario_id: usuario.id,
        nombre_usuario: usuario.perfil?.nombre_usuario ?? null,
        nombre_completo: usuario.perfil?.nombre_completo ?? null,
        cargo_cee: solicitud?.cargo_cee ?? null,
        hasta,
        renovado_hasta: null,
      });
    }
  }
  return [...porUsuario.values()];
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerSolicitudAdmin(id, adminId) {
  const s = await prisma.solicitudRol.findUnique({
    where: { id },
    include: {
      carrera: CARRERA_SELECT,
      usuario: { select: SOLICITANTE_SELECT },
      resolutor: { select: AUTOR_PUBLICO_SELECT },
    },
  });
  if (!s) throw new NotFoundError('Solicitud');

  const archivos = await prisma.archivo.findMany({
    where: { tipo_contenido: TIPO_CONTENIDO, contenido_id: id },
    select: { id: true, nombre_archivo: true, tipo_mime: true, tamanio: true },
  });

  // solo tiene sentido mostrar la vigencia mientras se pueda aprobar
  const vigencia_propuesta =
    s.estado === ESTADOS_SOLICITUD.PENDIENTE
      ? await calcularVigencia(prisma, s, hoyEnChile())
      : null;

  // igual que la vigencia: en una ya resuelta mostraría los cargos de hoy, no
  // los que había al decidir
  const cargos_vigentes =
    s.estado === ESTADOS_SOLICITUD.PENDIENTE
      ? await listarCargosVigentes(s, hoyEnChile())
      : null;

  // mientras se pueda aprobar: si tiene sanciones con efecto vigentes (solo
  // su término; el motivo está en la ficha)
  let sanciones_vigentes = null;
  if (s.estado === ESTADOS_SOLICITUD.PENDIENTE) {
    const { restriccion, suspension } = await obtenerSancionesVigentes(
      s.usuario_id,
    );
    const termino = (sancion) => (sancion ? { hasta: sancion.hasta } : null);
    sanciones_vigentes = {
      restriccion: termino(restriccion),
      suspension: termino(suspension),
    };
  }

  return {
    ...formatearSolicitudAdmin(s, adminId),
    cantidad_respaldos: archivos.length,
    archivos,
    vigencia_propuesta,
    cargos_vigentes,
    sanciones_vigentes,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// 'YYYY-MM-DD' de una fecha @db.Date (viene a medianoche UTC).
const aDia = (fecha) => fecha.toISOString().slice(0, 10);

// Aprueba una solicitud pendiente y crea el cargo. La vigencia la calcula
// calcularVigencia con `tx`: es la misma función que muestra el detalle, así
// que lo mostrado y lo guardado no pueden divergir.
async function aprobarSolicitud(id, adminId) {
  const { solicitud, asignacion, vigencia } = await prisma.$transaction(
    async (tx) => {
      // Orden de bloqueo: usuario → solicitud, el mismo de la suspensión
      // permanente (crearSancion bloquea al usuario y luego cancela sus
      // solicitudes): al revés podrían interbloquearse. El dueño de una
      // solicitud no cambia, así que se puede leer antes de bloquear.
      const duena = await tx.solicitudRol.findUnique({
        where: { id },
        select: { usuario_id: true },
      });
      if (!duena) throw new NotFoundError('Solicitud');
      // serializa con crearSolicitud, la suspensión y otras aprobaciones
      await tx.$queryRaw`SELECT id FROM "usuarios" WHERE id = ${duena.usuario_id} FOR UPDATE`;
      await bloquearContenido(TIPO_CONTENIDO, id, tx);

      const previa = await tx.solicitudRol.findUnique({ where: { id } });
      if (previa.usuario_id === adminId) {
        throw new ForbiddenError(
          'No puedes resolver tu propia solicitud: debe resolverla otro moderador',
        );
      }
      if (previa.estado !== ESTADOS_SOLICITUD.PENDIENTE) {
        throw new ConflictError('La solicitud ya fue resuelta');
      }

      const solicitante = await tx.usuario.findUnique({
        where: { id: previa.usuario_id },
        select: { esta_activo: true, anonimizado_en: true },
      });
      if (!solicitante.esta_activo || solicitante.anonimizado_en) {
        throw new ConflictError(
          'La cuenta del solicitante ya no está activa: no se puede aprobar',
        );
      }

      // suspendido: no se le otorga un cargo. Con restricción sí (el detalle
      // lo advierte); la fila del usuario ya está bloqueada arriba
      const { suspension } = await obtenerSancionesVigentes(
        previa.usuario_id,
        tx,
      );
      if (suspension) {
        throw new ConflictError(
          'El solicitante tiene una suspensión vigente: no se puede aprobar',
        );
      }

      const sigueEnCarrera = await tx.usuarioCarrera.findFirst({
        where: { usuario_id: previa.usuario_id, carrera_id: previa.carrera_id },
        select: { carrera_id: true },
      });
      if (!sigueEnCarrera) {
        throw new ConflictError(
          'El solicitante ya no pertenece a esa carrera: no se puede aprobar',
        );
      }

      const vigencia = await calcularVigencia(tx, previa, hoyEnChile());

      const asignacion = await tx.asignacionRol.create({
        data: {
          usuario_id: previa.usuario_id,
          tipo: previa.tipo,
          carrera_id: previa.carrera_id,
          desde: vigencia.desde,
          hasta: vigencia.hasta,
          aprobada_por: adminId,
        },
      });

      const solicitud = await tx.solicitudRol.update({
        where: { id },
        data: {
          estado: ESTADOS_SOLICITUD.APROBADA,
          resuelta_en: new Date(),
          resuelta_por: adminId,
          asignacion_id: asignacion.id,
        },
        include: {
          carrera: CARRERA_SELECT,
          // correo y estado: solo para el correo de aviso; no se devuelven
          usuario: {
            select: { ...SOLICITANTE_SELECT, correo: true, esta_activo: true },
          },
          resolutor: { select: AUTOR_PUBLICO_SELECT },
        },
      });

      await registrarAccionAdmin(tx, {
        admin_id: adminId,
        tipo: TIPOS_ACCION_ADMIN.SOLICITUD_APROBADA,
        entidad_tipo: TIPO_CONTENIDO,
        entidad_id: id,
        afectado_id: previa.usuario_id,
        detalle: {
          tipo: previa.tipo,
          carrera_id: previa.carrera_id,
          desde: aDia(vigencia.desde),
          hasta: aDia(vigencia.hasta),
        },
      });

      return { solicitud, asignacion, vigencia };
    },
  );

  // Después del commit; tanto notificar() como enviarCorreo() registran fallos.
  const dmy = (f) => aDia(f).split('-').reverse().join('-');
  await notificar({
    usuarioId: solicitud.usuario_id,
    actorId: adminId,
    tipo: 'solicitud_cargo_resuelta',
    titulo: 'Solicitud de cargo aprobada',
    mensaje: `Tu solicitud del cargo de ${ETIQUETA_CARGO[solicitud.tipo]} en ${solicitud.carrera.nombre} fue aprobada. Vigencia: del ${dmy(vigencia.desde)} al ${dmy(vigencia.hasta)}.`,
    enlace: '/solicitar-cargo',
  });

  // enviarCorreo no lanza: si falla, lo registra en el log
  if (solicitud.usuario.esta_activo) {
    await enviarCorreo({
      para: solicitud.usuario.correo,
      ...plantillaCargoAprobado({
        etiqueta: ETIQUETA_CARGO[solicitud.tipo],
        carrera: solicitud.carrera.nombre,
        desde: formatearFechaCargo(vigencia.desde),
        hasta: formatearFechaCargo(vigencia.hasta),
      }),
    });
  }

  return {
    ...formatearSolicitudAdmin(solicitud, adminId),
    vigencia,
    asignacion_id: asignacion.id,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Rechaza una solicitud pendiente. El motivo lo ve el solicitante; quién
// rechazó solo lo ven los superadmins. El texto del motivo NO va al historial.
async function rechazarSolicitud(id, adminId, motivo) {
  const rechazada = await prisma.$transaction(async (tx) => {
    // lanza NotFoundError si no existe
    await bloquearContenido(TIPO_CONTENIDO, id, tx);

    const solicitud = await tx.solicitudRol.findUnique({ where: { id } });
    if (solicitud.usuario_id === adminId) {
      throw new ForbiddenError(
        'No puedes resolver tu propia solicitud: debe resolverla otro moderador',
      );
    }
    if (solicitud.estado !== ESTADOS_SOLICITUD.PENDIENTE) {
      throw new ConflictError('La solicitud ya fue resuelta');
    }

    const actualizada = await tx.solicitudRol.update({
      where: { id },
      data: {
        estado: ESTADOS_SOLICITUD.RECHAZADA,
        resuelta_en: new Date(),
        resuelta_por: adminId,
        motivo_rechazo: motivo,
      },
      include: {
        carrera: CARRERA_SELECT,
        usuario: { select: SOLICITANTE_SELECT },
        resolutor: { select: AUTOR_PUBLICO_SELECT },
      },
    });

    await registrarAccionAdmin(tx, {
      admin_id: adminId,
      tipo: TIPOS_ACCION_ADMIN.SOLICITUD_RECHAZADA,
      entidad_tipo: TIPO_CONTENIDO,
      entidad_id: id,
      afectado_id: solicitud.usuario_id,
      detalle: { tipo: solicitud.tipo, carrera_id: solicitud.carrera_id },
    });

    return actualizada;
  });

  // Después del commit; notificar() no lanza. No se copia el motivo: la
  // campana lleva a /solicitar-cargo, donde ya se muestra.
  await notificar({
    usuarioId: rechazada.usuario_id,
    actorId: adminId,
    tipo: 'solicitud_cargo_resuelta',
    titulo: 'Solicitud de cargo rechazada',
    mensaje: `Tu solicitud del cargo de ${ETIQUETA_CARGO[rechazada.tipo]} en ${rechazada.carrera.nombre} fue rechazada. Revisa el motivo en Solicitar cargo.`,
    enlace: '/solicitar-cargo',
  });

  return formatearSolicitudAdmin(rechazada, adminId);
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  listarSolicitudesAdmin,
  obtenerSolicitudAdmin,
  aprobarSolicitud,
  rechazarSolicitud,
  calcularVigencia,
};