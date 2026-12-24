import { prisma } from '../../config/configDb.js';
import { ESTADOS_REPORTE } from '../../shared/moderation/reports.constants.js';
import { ESTADOS_SOLICITUD } from '../cargos/solicitudes.constants.js';

// Conteos para el panel de administración del Inicio y la gestión de usuarios
// (usuarios_registrados, dato informativo). Los reportes se cuentan por
// CONTENIDO (como la cola de moderación agrupa), no por reporte suelto.
async function obtenerResumen() {
  const [
    contenidosReportados,
    solicitudesPendientes,
    usuariosRegistrados,
  ] = await Promise.all([
    prisma.reporte.groupBy({
      by: ['tipo_contenido', 'contenido_id'],
      where: { estado: ESTADOS_REPORTE.PENDIENTE },
    }),
    prisma.solicitudRol.count({
      where: { estado: ESTADOS_SOLICITUD.PENDIENTE },
    }),
    // sin las cuentas eliminadas (anonimizadas). Las que tienen la eliminación
    // programada sí cuentan: aún pueden cancelarla
    prisma.usuario.count({ where: { anonimizado_en: null } }),
  ]);

  return {
    reportes_pendientes: contenidosReportados.length,
    solicitudes_pendientes: solicitudesPendientes,
    usuarios_registrados: usuariosRegistrados,
  };
}

export { obtenerResumen };