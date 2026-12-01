// Etiqueta del estado de un reporte en «Mis reportes». Sin punto: el ícono la
// distingue del módulo (que también lleva color), por ejemplo «En revisión»
// (ámbar) en un anuncio, o «Contenido eliminado» (rojo) en un producto.
// Colores propios de esta pantalla: el panel de moderación usa ESTADO_BADGE.
const ESTADOS = {
  pendiente: {
    label: 'En revisión',
    icono: 'ti-clock',
    clases: 'bg-amber-400/10 text-amber-400',
  },
  resuelto: {
    label: 'Resuelto',
    icono: 'ti-circle-check',
    clases: 'bg-emerald-400/10 text-emerald-400',
    descripcion:
      'Moderación revisó tu reporte y el problema se solucionó, sin necesidad de eliminar el contenido.',
  },
  descartado: {
    label: 'Descartado',
    icono: 'ti-circle-x',
    clases: 'bg-white/[0.07] text-neutral-300',
    descripcion:
      'Moderación revisó el contenido y no encontró incumplimientos de las normas.',
  },
  contenido_eliminado: {
    label: 'Contenido eliminado',
    icono: 'ti-trash',
    clases: 'bg-red-500/15 text-red-400 ring-1 ring-inset ring-red-500/30',
    descripcion:
      'El contenido se eliminó, ya sea por moderación o por la persona que lo publicó.',
  },
};

// descripcion: tooltip nativo (title), como InfoTooltip. Solo en los estados
// cerrados: «En revisión» se entiende solo.
export default function EstadoReporte({ estado }) {
  const { label, icono, clases, descripcion } =
    ESTADOS[estado] ?? ESTADOS.pendiente;

  return (
    <span
      title={descripcion}
      tabIndex={descripcion ? 0 : undefined}
      className={`flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${clases} ${descripcion ? 'cursor-help' : ''
        }`}
    >
      <i className={`ti ${icono} text-[12px]`} />
      {label}
    </span>
  );
}