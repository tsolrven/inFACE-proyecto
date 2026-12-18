//! tarea programada: borra los archivos guardados como evidencia de un contenido
//! reportado, 30 días después de cerrarse su último reporte. Corre al arrancar y
//! luego cada 6 horas; es idempotente.
import logger from '../lib/logger.js';
import { limpiarEvidenciaVencida } from '../shared/moderation/reports.evidence.service.js';

const CADA_6_HORAS = 6 * 60 * 60 * 1000;

async function ejecutar() {
  try {
    const n = await limpiarEvidenciaVencida();
    if (n > 0) logger.info('Limpieza de evidencia de reportes', { contenidos: n });
  } catch (error) {
    logger.error('Falló la limpieza de evidencia', { error: error.message });
  }
}

function iniciarLimpiezaEvidencia() {
  // 2 minutos y medio después de arrancar: no compite con las otras tareas
  setTimeout(ejecutar, 150 * 1000).unref();
  setInterval(ejecutar, CADA_6_HORAS).unref();
}

export { iniciarLimpiezaEvidencia };