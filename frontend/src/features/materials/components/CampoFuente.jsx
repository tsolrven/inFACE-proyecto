import Campo from '@/shared/components/form/Campo';
import CharCounter from '@/shared/components/ui/CharCounter';
import { inputClasses } from '@/shared/components/form/inputClasses';
import { FUENTE_MAX } from '@/features/materials/utils/limites';

// Fuente o autor original de un material (opcional), con el recordatorio de
// subir solo lo que se puede compartir. Formularios de subir y editar.
export default function CampoFuente({ value, onChange }) {
  return (
    <Campo
      label='Fuente / autor original (opcional)'
      extra={
        <CharCounter
          value={value}
          max={FUENTE_MAX}
        />
      }
    >
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='Ej: Prof. Juan Pérez, Guía 3, 2025'
        aria-label='Fuente o autor original'
        maxLength={FUENTE_MAX}
        className={inputClasses}
      />
      <p className='text-[11px] text-neutral-500'>
        Sube solo material que puedas compartir y menciona la fuente.
      </p>
    </Campo>
  );
}