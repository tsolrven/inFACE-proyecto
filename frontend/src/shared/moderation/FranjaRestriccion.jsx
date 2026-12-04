import { useRestriccion } from './useRestriccion';
import { formatearFechaSancion } from './sancionUi';

// Aviso fijo bajo la barra superior mientras dure la restricción: explica una
// sola vez plazo, alcance y motivo (los tooltips de cada botón quedan cortos).
export default function FranjaRestriccion() {
  const { restriccion } = useRestriccion();
  if (!restriccion) return null;

  return (
    <div className='flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-[12.5px] leading-relaxed text-amber-200'>
      <i className='ti ti-lock mt-[3px] flex-shrink-0' aria-hidden='true' />
      <p>
        <span className='font-medium'>
          Tu cuenta tiene una restricción hasta el{' '}
          {formatearFechaSancion(restriccion.hasta)}.
        </span>{' '}
        Mientras dure no puedes publicar, comentar ni editar contenido; sí
        puedes leer, votar, guardar y reportar.
        {restriccion.motivo && ` Motivo: ${restriccion.motivo}`}
      </p>
    </div>
  );
}