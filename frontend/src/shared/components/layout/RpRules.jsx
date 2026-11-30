//! lista numerada de reglas para el panel derecho.
//! `color` (opcional): el del módulo para los números; sin él, rosado.

import { textoModulo } from '@/shared/lib/coloresModulo';

export default function RpRules({ items = [], color }) {
  return (
    <div className='flex flex-col'>
      {items.map((rule, index) => (
        <div
          key={index}
          className='flex gap-2 border-t border-white/[0.07] py-1.5 first:border-t-0 first:pt-0'
        >
          <span
            className={`mt-0.5 w-4 flex-shrink-0 text-[10px] font-bold ${textoModulo(color)}`}
          >
            {index + 1}
          </span>
          <span className='text-[11.5px] text-neutral-400'>{rule}</span>
        </div>
      ))}
    </div>
  );
}