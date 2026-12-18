import { BadRequestError } from '../../errors/appError.js';
import {
  CLASES_ELIMINACION,
  ORIGENES_MODERACION,
  RESPUESTA_LIMPIEZA,
} from './reports.constants.js';

// Contexto de una eliminación por moderación: viaja como `respuesta` desde la
// pantalla que la pide hasta eliminarContenido / eliminarComentario.

// Eliminación directa (menú «Eliminar (moderación)»). `texto` y
// `personalizada` son lo que lee cerrarReportesPorEliminacion si el contenido
// tenía reportes pendientes; sin `texto` usa la respuesta predeterminada.
function contextoDirecto({ clase, motivo, nota }) {
  return {
    origen: ORIGENES_MODERACION.DIRECTA,
    clase,
    motivo,
    nota: nota || null,
    ...(clase === CLASES_ELIMINACION.LIMPIEZA && { texto: RESPUESTA_LIMPIEZA }),
  };
}

// Solo la pantalla de reportes exige que queden reportes pendientes.
function vieneDeReportes(contexto) {
  return !!contexto && contexto.origen !== ORIGENES_MODERACION.DIRECTA;
}

function esLimpieza(contexto) {
  return contexto?.clase === CLASES_ELIMINACION.LIMPIEZA;
}

// Eliminar contenido ajeno siempre lleva contexto: desde reportes o directa con
// su motivo. Sin él es el DELETE de siempre, que queda solo para lo propio.
function exigirContexto(contexto) {
  if (!contexto) {
    throw new BadRequestError(
      'Indica el motivo para eliminar contenido de otra persona. Si no ves esa opción, recarga la página.',
    );
  }
}

// Lo que guarda AccionAdmin.detalle de una eliminación, además del título.
// `reportes`: ids de los que cerró ESTA eliminación.
function detalleEliminacion(contexto, { reportes, copia }) {
  const desdeReportes = vieneDeReportes(contexto);
  return {
    origen: desdeReportes
      ? ORIGENES_MODERACION.REPORTES
      : ORIGENES_MODERACION.DIRECTA,
    clase: desdeReportes
      ? CLASES_ELIMINACION.NORMAS
      : (contexto?.clase ?? null),
    motivo: contexto?.motivo ?? null,
    nota: contexto?.nota ?? null,
    reportes,
    copia,
  };
}

export {
  contextoDirecto,
  vieneDeReportes,
  esLimpieza,
  exigirContexto,
  detalleEliminacion,
};