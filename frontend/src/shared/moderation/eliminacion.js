import { eliminarPorModeracion } from '@/shared/moderation/reports.api';
import { MOTIVOS_REPORTE } from '@/shared/moderation/reportReasons';

// Eliminación directa («Eliminar (moderación)»). Clases, motivos y límites
// deben coincidir con el backend (reports.constants.js y reports.validation.js).
export const CLASES_ELIMINACION = { NORMAS: 'normas', LIMPIEZA: 'limpieza' };

export const NOTA_MIN = 5;
export const NOTA_MAX = 500;

const MOTIVOS_LIMPIEZA = [
  {
    value: 'desactualizado',
    label: 'Desactualizado',
    descripcion: 'Ya no está vigente o dejó de ser útil.',
  },
  {
    value: 'duplicado',
    label: 'Duplicado',
    descripcion: 'Ya existe otra publicación igual o equivalente.',
  },
  {
    value: 'sin_contenido',
    label: 'De prueba o sin contenido',
    descripcion: 'Se publicó para probar o no tiene contenido real.',
  },
  {
    value: 'otro',
    label: 'Otro',
    descripcion: 'Otra razón de mantenimiento que no está en esta lista.',
    requiereDetalle: true,
  },
];

// Por incumplir las normas se usan los mismos motivos que al reportar.
export const MOTIVOS_POR_CLASE = {
  [CLASES_ELIMINACION.NORMAS]: MOTIVOS_REPORTE,
  [CLASES_ELIMINACION.LIMPIEZA]: MOTIVOS_LIMPIEZA,
};

export const ETIQUETA_CLASE = {
  [CLASES_ELIMINACION.NORMAS]: 'Incumple las normas',
  [CLASES_ELIMINACION.LIMPIEZA]: 'Limpieza',
};

export function obtenerMotivoEliminacion(clase, motivo) {
  return MOTIVOS_POR_CLASE[clase]?.find((m) => m.value === motivo) ?? null;
}

// Para el mutationFn de «eliminar» de cada módulo. Con `moderacion` ({ clase,
// motivo, nota }) elimina como administradora; sin él, `eliminarPropio(id)`.
export function eliminarContenido(
  tipo,
  { id, moderacion = null },
  eliminarPropio,
) {
  return moderacion
    ? eliminarPorModeracion(tipo, id, moderacion)
    : eliminarPropio(id);
}

// Pantallas de administración que cambian tras eliminar por moderación: cola
// de reportes, fichas, historial y conteos del Inicio.
export function invalidarTrasModerar(qc) {
  qc.invalidateQueries({ queryKey: ['reporte'] });
  qc.invalidateQueries({ queryKey: ['usuario'] });
  qc.invalidateQueries({ queryKey: ['admin', 'historial'] });
  qc.invalidateQueries({ queryKey: ['inicio'] });
}