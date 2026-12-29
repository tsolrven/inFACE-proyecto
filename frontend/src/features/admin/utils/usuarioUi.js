import { ROL_LABEL } from '@/shared/auth/roles';

// Límites de la búsqueda. La fuente de verdad es el backend
// (modules/admin/usuarios.validation.js): mantener ambos iguales.
export const BUSQUEDA_MIN = 2;
export const BUSQUEDA_MAX = 100;

// Filtros de la lista (?filtro=). Los ids son los del backend
// (modules/admin/usuariosFiltros.service.js).
export const FILTROS_USUARIO = [
  { id: 'sancionados', label: 'Con sanción vigente' },
  { id: 'reportados', label: 'Con reportes pendientes' },
  { id: 'cee', label: 'CEE' },
  { id: 'tutores', label: 'Tutores' },
  { id: 'por_vencer', label: 'Cargo por vencer' },
];

const FORMATO_FECHA = { day: 'numeric', month: 'short', year: 'numeric' };

// el vencimiento de un cargo es una fecha sin hora (medianoche UTC): en UTC,
// para que el día no se corra
export function fechaDeCargo(hasta) {
  return new Date(hasta).toLocaleDateString('es-CL', {
    ...FORMATO_FECHA,
    timeZone: 'UTC',
  });
}

const SANCION_LABEL = { restriccion: 'Restricción', suspension: 'Suspensión' };

// «Suspensión hasta el 3 ene 2027» o «Restricción sin término»
export function textoSancion({ tipo, hasta }) {
  const etiqueta = SANCION_LABEL[tipo] ?? tipo;
  return hasta
    ? `${etiqueta} hasta el ${new Date(hasta).toLocaleDateString('es-CL', FORMATO_FECHA)}`
    : `${etiqueta} sin término`;
}

// "Superadmin · Personal institucional": el superadmin hereda los permisos de
// su rol base
export function etiquetaRol({ rol, rol_base }) {
  const base = ROL_LABEL[rol] ?? rol;
  return rol === 'superadmin' && rol_base
    ? `${base} · ${ROL_LABEL[rol_base] ?? rol_base}`
    : base;
}

// 'activa' no lleva insignia: es el estado normal.
export const ESTADO_CUENTA_LABEL = {
  inactiva: 'Inactiva',
  eliminacion_programada: 'Eliminación programada',
  anonimizada: 'Cuenta anonimizada',
};

export const ESTADO_CUENTA_BADGE = {
  inactiva: 'bg-neutral-500/10 text-neutral-500',
  eliminacion_programada: 'bg-amber-400/10 text-amber-400',
  anonimizada: 'bg-neutral-500/10 text-neutral-500',
};