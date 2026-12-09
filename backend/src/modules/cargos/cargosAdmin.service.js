import { prisma } from '../../config/configDb.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/appError.js';
import { hoyEnChile } from '../../shared/auth/cargos.js';
import { formatearFechaCargo } from '../../shared/auth/cargosAvisos.service.js';
import {
  TIPOS_ACCION_ADMIN,
  registrarAccionAdmin,
} from '../../shared/moderation/adminActions.js';
import { notificar } from '../../shared/notifications/notifications.service.js';
import { enviarCorreo } from '../../lib/email/email.service.js';
import {
  plantillaCargoRevocado,
  plantillaRenovacionCancelada,
} from '../../lib/email/cargo.plantilla.js';
// ────────────────────────────────────────────────────────────────────────────────────────
const ETIQUETA_CARGO = { cee: 'CEE', tutor: 'tutor' };

// 'YYYY-MM-DD' de una fecha @db.Date (viene a medianoche UTC).
const aDia = (fecha) => fecha.toISOString().slice(0, 10);

// Revoca un cargo antes de su vencimiento. El motivo se guarda en la
// asignación (lo ven solo los superadmins); NO se copia al historial.
// - Cargo vigente: se revocan también sus renovaciones ya aprobadas (mismo
//   tipo y carrera, empiezan después). Si no, la persona recuperaría el cargo
//   sola el día en que empieza la renovación.
// - Renovación por comenzar: se revoca solo ella; el cargo actual sigue.
async function revocarCargo(id, adminId, motivo) {
  const hoy = hoyEnChile();

  const { asignacion, esRenovacion, renovacionesRevocadas } =
    await prisma.$transaction(async (tx) => {
      // Orden de bloqueo: usuario → asignaciones, el mismo de la suspensión
      // permanente y de aprobarSolicitud. Bloquear al usuario también impide
      // que se apruebe una renovación nueva mientras se revoca. El dueño de
      // una asignación no cambia, así que se puede leer antes de bloquear.
      const duena = await tx.asignacionRol.findUnique({
        where: { id },
        select: { usuario_id: true },
      });
      if (!duena) throw new NotFoundError('Cargo');
      await tx.$queryRaw`SELECT id FROM "usuarios" WHERE id = ${duena.usuario_id} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "asignaciones_rol" WHERE id = ${id} FOR UPDATE`;

      const actual = await tx.asignacionRol.findUnique({ where: { id } });

      if (actual.usuario_id === adminId) {
        throw new ForbiddenError(
          'No puedes revocar tu propio cargo: debe hacerlo otro moderador',
        );
      }
      if (actual.revocada_en) {
        throw new ConflictError('El cargo ya fue revocado');
      }
      if (actual.hasta < hoy) {
        throw new ConflictError('El cargo ya venció');
      }

      const esRenovacion = actual.desde > hoy;
      const renovaciones = esRenovacion
        ? []
        : await tx.asignacionRol.findMany({
          where: {
            usuario_id: actual.usuario_id,
            tipo: actual.tipo,
            carrera_id: actual.carrera_id,
            revocada_en: null,
            desde: { gt: actual.hasta },
          },
          select: { id: true, desde: true, hasta: true },
        });

      const afectadas = [actual, ...renovaciones];
      await tx.asignacionRol.updateMany({
        where: { id: { in: afectadas.map((a) => a.id) } },
        data: {
          revocada_en: new Date(),
          revocada_por: adminId,
          motivo_revocacion: motivo,
        },
      });

      // una entrada por asignación, igual que en la suspensión permanente
      for (const a of afectadas) {
        await registrarAccionAdmin(tx, {
          admin_id: adminId,
          tipo: TIPOS_ACCION_ADMIN.CARGO_REVOCADO,
          entidad_tipo: 'asignacion_rol',
          entidad_id: a.id,
          afectado_id: actual.usuario_id,
          detalle: {
            tipo: actual.tipo,
            carrera_id: actual.carrera_id,
            desde: aDia(a.desde),
            hasta: aDia(a.hasta),
          },
        });
      }

      const asignacion = await tx.asignacionRol.findUnique({
        where: { id },
        include: {
          carrera: { select: { id: true, nombre: true } },
          // para el correo de aviso (RF-T-23); no se devuelve en la respuesta
          usuario: { select: { correo: true, esta_activo: true } },
        },
      });
      return {
        asignacion,
        esRenovacion,
        renovacionesRevocadas: renovaciones.length,
      };
    });

  // Después del commit; notificar() no lanza. No se muestra el motivo al
  // afectado: es información de moderación.
  const etiqueta = ETIQUETA_CARGO[asignacion.tipo];
  const carrera = asignacion.carrera.nombre;
  const desde = formatearFechaCargo(asignacion.desde);

  await notificar({
    usuarioId: asignacion.usuario_id,
    actorId: adminId,
    tipo: 'cargo_revocado',
    titulo: esRenovacion
      ? 'La renovación de tu cargo fue cancelada'
      : 'Tu cargo fue revocado',
    mensaje: esRenovacion
      ? `La renovación de tu cargo de ${etiqueta} en ${carrera}, que empezaba el ${desde}, fue cancelada por la administración. Tu cargo actual no cambia.`
      : `Tu cargo de ${etiqueta} en ${carrera} fue revocado por la administración${renovacionesRevocadas ? ', junto con su renovación ya aprobada' : ''}.`,
    enlace: '/solicitar-cargo',
  });

  if (asignacion.usuario.esta_activo) {
    await enviarCorreo({
      para: asignacion.usuario.correo,
      ...(esRenovacion
        ? plantillaRenovacionCancelada({ etiqueta, carrera, desde })
        : plantillaCargoRevocado({
          etiqueta,
          carrera,
          conRenovacion: renovacionesRevocadas > 0,
        })),
    });
  }

  return {
    id: asignacion.id,
    tipo: asignacion.tipo,
    carrera: asignacion.carrera,
    desde: asignacion.desde,
    hasta: asignacion.hasta,
    revocada_en: asignacion.revocada_en,
    motivo_revocacion: asignacion.motivo_revocacion,
    renovaciones_revocadas: renovacionesRevocadas,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { revocarCargo };