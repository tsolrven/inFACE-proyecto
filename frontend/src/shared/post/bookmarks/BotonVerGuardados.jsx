import { colorDeModulo } from '@/shared/config/modulos';

// Interruptor de Guardados junto al buscador del banner: un clic muestra lo
// guardado, otro vuelve a las publicaciones. Activo: el color del módulo (el
// webfont de Tabler no dibuja ti-bookmark-filled, así que el ícono no cambia).
//   activo:    se están mostrando los guardados
//   onCambiar: recibe el nuevo valor (true = guardados)
//   modulo:    clave del módulo ('foro', 'materiales'...) para el color activo
export default function BotonVerGuardados({ activo, onCambiar, modulo }) {
  return (
    <button
      type='button'
      aria-pressed={activo}
      aria-label='Guardados'
      title={activo ? 'Volver a las publicaciones' : 'Ver tus guardados'}
      onClick={() => onCambiar(!activo)}
      className={`flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-[10px] border transition-colors ${activo
          ? colorDeModulo(modulo).activo
          : 'border-white/[0.07] bg-white/[0.06] text-neutral-400 hover:border-white/[0.14] hover:text-neutral-100'
        }`}
    >
      <i className='ti ti-bookmark text-[16px]' />
    </button>
  );
}