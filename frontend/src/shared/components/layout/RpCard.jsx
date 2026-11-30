//! tarjeta genérica del panel derecho. Recibe un título, un ícono de Tabler y cualquier contenido como children.
//! Dentro del panel flotante (panelIntegrado) es una sección sin recuadro.

import { usePanelIntegrado } from '@/shared/components/layout/panelIntegrado';

export default function RpCard({
  title,
  icon,
  iconColor = 'text-pink-500',
  children,
}) {
  const integrado = usePanelIntegrado();

  return (
    <div
      className={
        integrado
          ? 'px-4 py-3.5'
          : 'rounded-[14px] border border-white/[0.06] bg-[#1E1E24] p-3'
      }
    >
      <div className='mb-2.5 flex items-center gap-1.5'>
        <i className={`ti ${icon} text-sm ${iconColor}`} />
        <span className='text-[11.5px] font-bold uppercase tracking-[0.6px] text-neutral-400'>
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}