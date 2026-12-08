//! tarea programada: reenvía los correos de reportes cerrados que no salieron
//! (backend reiniciado antes de enviarlos, SMTP caído o envío atascado). Corre
//! al minuto de arrancar y luego cada 10 minutos. Cada reporte se intenta
//! como máximo 5 veces en total; después queda para el reintento manual.
import logger from '../lib/logger.js';
import { reintentarCorreosPendientes } from '../shared/moderation/reports.notifications.js';

const CADA_10_MINUTOS = 10 * 60 * 1000;

// una pasada lenta (SMTP que no responde) no se solapa con la siguiente
let enCurso = false;

async function ejecutar() {
  if (enCurso) return;
  enCurso = true;
  try {
    const n = await reintentarCorreosPendientes();
    if (n > 0) logger.info('Correos de reportes reintentados', { cantidad: n });
  } catch (error) {
    logger.error('Falló el reintento de correos de reportes', {
      error: error.message,
    });
  } finally {
    enCurso = false;
  }
}

function iniciarCorreosReportes() {
  setTimeout(ejecutar, 60 * 1000).unref();
  setInterval(ejecutar, CADA_10_MINUTOS).unref();
}

export { iniciarCorreosReportes };