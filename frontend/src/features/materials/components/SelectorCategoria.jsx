import Campo from '@/shared/components/form/Campo';
import { CATEGORIAS } from '@/features/materials/utils/categorias';

// Categoría de un material (obligatoria) en los formularios de subir y editar.
export default function SelectorCategoria({ value, onChange }) {
  return (
    <Campo label='Categoría'>
      <div className='flex flex-wrap gap-1.5'>
        {CATEGORIAS.map((c) => {
          const activa = value === c.id;
          return (
            <button
              key={c.id}
              type='button'
              aria-pressed={activa}
              onClick={() => onChange(c.id)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${activa
                  ? 'border-acento/40 bg-acento/10 text-acento'
                  : 'border-white/[0.07] text-neutral-500 hover:border-white/[0.18] hover:text-neutral-200'
                }`}
            >
              <i className={`ti ${c.icon} text-[13px]`} />
              {c.label}
            </button>
          );
        })}
      </div>
    </Campo>
  );
}