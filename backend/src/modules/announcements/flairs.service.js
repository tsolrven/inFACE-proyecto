import { prisma } from '../../config/configDb.js';
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
  ConflictError,
} from '../../errors/appError.js';
import logger from '../../lib/logger.js';
import {
  esStaff,
  puedePublicarAnuncioEn,
} from '../../shared/auth/permissions.js';
import { notificarVarios } from '../../shared/notifications/notifications.service.js';
import { hoyEnChile, filtroCargoVigente } from '../../shared/auth/cargos.js';
import { MAX_FLAIRS, normalizarNombreFlair } from './flairs.validation.js';
import {
  registrarAccionAdmin,
  TIPOS_ACCION_ADMIN,
} from '../../shared/moderation/adminActions.js';
// ────────────────────────────────────────────────────────────────────────────────────────
const MENSAJE_DUPLICADO = 'Ya existe un flair con ese nombre en esta carrera';

function formatearFlair(flair) {
  return {
    id: flair.id,
    carrera_id: flair.carrera_id,
    nombre: flair.nombre,
    color: flair.color,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// La condición de carrera entre dos creaciones iguales la resuelve el índice único:
// aquí se traduce su error a un mensaje claro.
function traducirDuplicado(err) {
  if (err?.code === 'P2002') return new ConflictError(MENSAJE_DUPLICADO);
  return err;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cualquier usuario con sesión ve los flairs de cualquier carrera; por defecto
// el controlador pasa la suya.
async function listarFlairs({ carrera_id }) {
  if (!carrera_id) return [];

  const flairs = await prisma.flair.findMany({
    where: { carrera_id },
    orderBy: [{ nombre_normalizado: 'asc' }, { id: 'asc' }],
  });
  return flairs.map(formatearFlair);
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearFlair({ usuario, nombre, color }) {
  // la carrera es siempre la del usuario: no viaja en el body
  const destino = usuario.carrera_id;
  if (!destino) throw new BadRequestError('No tienes una carrera asignada');
  if (!puedePublicarAnuncioEn(usuario, destino)) {
    throw new ForbiddenError(
      'No tienes permiso para administrar flairs en esta carrera',
    );
  }

  const carrera = await prisma.carrera.findUnique({
    where: { id: destino },
    select: { id: true },
  });
  if (!carrera) throw new NotFoundError('Carrera');

  try {
    const flair = await prisma.$transaction(async (tx) => {
      // bloqueo por CARRERA (el mismo de fijarAnuncio): dos cargos creando a
      // la vez no superan el tope. Se libera al terminar la transacción
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${destino}))`;

      const cantidad = await tx.flair.count({ where: { carrera_id: destino } });
      if (cantidad >= MAX_FLAIRS) {
        throw new BadRequestError(
          `Tu carrera ya tiene ${cantidad} flairs (el máximo es ${MAX_FLAIRS}): elimina uno para crear otro`,
        );
      }

      return tx.flair.create({
        data: {
          carrera_id: destino,
          nombre,
          nombre_normalizado: normalizarNombreFlair(nombre),
          color,
        },
      });
    });
    return formatearFlair(flair);
  } catch (err) {
    throw traducirDuplicado(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Editar: CEE o tutor de la carrera del flair. Eliminar ({ eliminar: true }):
// además el superadmin, como moderación.
async function exigirPermisoSobreFlair(id, usuario, { eliminar = false } = {}) {
  const flair = await prisma.flair.findUnique({ where: { id } });
  if (!flair) throw new NotFoundError('Flair');

  const permitido =
    (eliminar && esStaff(usuario.rol)) ||
    puedePublicarAnuncioEn(usuario, flair.carrera_id);
  if (!permitido) {
    throw new ForbiddenError(
      'No tienes permiso para administrar flairs en esta carrera',
    );
  }
  return flair;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizarFlair(id, usuario, { nombre, color }) {
  const flair = await exigirPermisoSobreFlair(id, usuario);

  // sin campos: nada que escribir
  if (nombre === undefined && color === undefined) return formatearFlair(flair);

  try {
    const actualizado = await prisma.flair.update({
      where: { id },
      data: {
        ...(nombre !== undefined && {
          nombre,
          nombre_normalizado: normalizarNombreFlair(nombre),
        }),
        ...(color !== undefined && { color }),
      },
    });
    return formatearFlair(actualizado);
  } catch (err) {
    throw traducirDuplicado(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Avisa (solo campana, sin correo) a los CEE y tutores de la carrera del flair.
// Nunca debe hacer fallar la eliminación.
async function avisarFlairEliminado(flair) {
  try {
    const asignaciones = await prisma.asignacionRol.findMany({
      where: {
        carrera_id: flair.carrera_id,
        ...filtroCargoVigente(hoyEnChile()),
        usuario: { esta_activo: true },
      },
      select: { usuario_id: true },
    });
    const destinatarios = [...new Set(asignaciones.map((a) => a.usuario_id))];
    await notificarVarios({
      usuarioIds: destinatarios,
      tipo: 'flair_eliminado',
      titulo: 'Un flair de tu carrera fue eliminado por moderación',
      mensaje: `Se eliminó el flair «${flair.nombre}». Los anuncios que lo usaban quedaron sin flair.`,
      enlace: '/anuncios-oficiales',
    });
  } catch (error) {
    logger.error('No se pudo avisar la eliminación del flair', {
      flair_id: flair.id,
      error: error.message,
    });
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarFlair(id, usuario) {
  const flair = await exigirPermisoSobreFlair(id, usuario, { eliminar: true });

  // Un superadmin con cargo vigente en la carrera del flair lo administra como
  // cualquier CEE o tutor: no es moderación (mismo criterio que contentCleanup
  // con el contenido propio; un flair no tiene autor, así que cuenta el cargo).
  const comoModeracion =
    esStaff(usuario.rol) && !puedePublicarAnuncioEn(usuario, flair.carrera_id);

  // los anuncios que lo usaban quedan sin flair (onDelete: SetNull en el esquema)
  await prisma.$transaction(async (tx) => {
    await tx.flair.delete({ where: { id } });
    if (comoModeracion) {
      await registrarAccionAdmin(tx, {
        admin_id: usuario.id,
        tipo: TIPOS_ACCION_ADMIN.FLAIR_ELIMINADO,
        entidad_tipo: 'flair',
        entidad_id: id,
        detalle: { nombre: flair.nombre, carrera_id: flair.carrera_id },
      });
    }
  });

  logger.info('Flair eliminado', { flair_id: id, eliminado_por: usuario.id });

  // moderación: se avisa a quienes administran los flairs
  if (comoModeracion) await avisarFlairEliminado(flair);
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { listarFlairs, crearFlair, actualizarFlair, eliminarFlair };