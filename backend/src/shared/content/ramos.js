import { prisma } from '../../config/configDb.js';
import { NotFoundError, ForbiddenError } from '../../errors/appError.js';
import { ROLES } from '../auth/permissions.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// Se publica solo en ramos de la propia carrera (leer, comentar y votar es
// libre). El docente no tiene carrera: publica en ramos de cualquiera.
// La usan el foro (crear hilo) y materiales (crear y mover de ramo).
async function exigirRamoDeSuCarrera(
  ramo_id,
  { carrera_id, rol_base },
  mensaje = 'No puedes publicar en un ramo de otra carrera',
) {
  const ramo = await prisma.ramo.findUnique({
    where: { id: ramo_id },
    select: { ramo_carrera: { select: { carrera_id: true } } },
  });
  if (!ramo) throw new NotFoundError('Ramo');
  if (rol_base === ROLES.DOCENTE) return;

  if (!ramo.ramo_carrera.some((rc) => rc.carrera_id === carrera_id)) {
    throw new ForbiddenError(mensaje);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { exigirRamoDeSuCarrera };