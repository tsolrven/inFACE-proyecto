import EncabezadoAccion from '@/features/admin/components/EncabezadoAccion';

// Una acción en una lista (Historial, eliminados de la ficha). Al pulsarla se
// abre su detalle.
export default function FilaAccion({ accion, onAbrir }) {
  return (
    <button
      type='button'
      onClick={onAbrir}
      className='w-full rounded-[12px] border border-white/[0.06] bg-[#1E1E24] p-4 text-left transition-colors hover:border-white/[0.16]'
    >
      <EncabezadoAccion accion={accion} />
    </button>
  );
}