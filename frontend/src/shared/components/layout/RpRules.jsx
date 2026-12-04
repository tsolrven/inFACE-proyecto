//! lista numerada de reglas para el panel derecho.
//! `modulo` (opcional): clave del módulo para el color de los números; sin
//! ella, rosado.

import { colorDeModulo } from '@/shared/config/modulos';

export default function RpRules({ items = [], modulo }) {
  return (
    <div className='flex flex-col'>
      {items.map((rule, index) => (
        <div
          key={index}
          className='flex gap-2 border-t border-white/[0.07] py-1.5 first:border-t-0 first:pt-0'
        >
          <span
            className={`mt-0.5 w-4 flex-shrink-0 text-[10px] font-bold ${colorDeModulo(modulo).texto}`}
          >
            {index + 1}
          </span>
          <span className='text-[11.5px] text-neutral-400'>{rule}</span>
        </div>
      ))}
    </div>
  );
}