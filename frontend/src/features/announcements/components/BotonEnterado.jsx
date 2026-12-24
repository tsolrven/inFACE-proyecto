import { useAuthStore } from '@/shared/auth/authStore';
import { useVotar } from '@/shared/post/votes/useVotar';
import { puedeMarcarEnterado } from '@/features/announcements/utils/permisos';

// "Enterado" = el voto positivo del anuncio (el backend no acepta negativos).
// Volver a pulsarlo quita la confirmación (el voto se alterna). Solo lo marca la
// carrera del anuncio: los demás ven el contador desactivado, salvo quien ya lo
// había marcado, que puede quitarlo.
export default function BotonEnterado({ anuncio }) {
  const votarMut = useVotar('anuncio');
  const esSuCarrera = useAuthStore((s) =>
    puedeMarcarEnterado(s.usuario, anuncio),
  );
  const enterado = anuncio.mi_voto === 'up';
  const titulo = enterado
    ? 'Quitar confirmación'
    : esSuCarrera
      ? 'Confirma que leíste este anuncio'
      : 'Solo para quienes pertenecen a la carrera del anuncio';
  const total = anuncio.votos_neto ?? 0;

  return (
    <button
      type='button'
      disabled={!esSuCarrera && !enterado}
      aria-pressed={enterado}
      title={titulo}
      onClick={(e) => {
        e.stopPropagation();
        votarMut.mutate({ id: anuncio.id, tipo: 'up' });
      }}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${enterado
          ? 'bg-amber-400 text-neutral-900'
          : 'bg-white/[0.06] text-neutral-400 enabled:hover:bg-amber-400/15 enabled:hover:text-amber-300'
        }`}
    >
      <i
        className='ti ti-thumb-up text-[14px]'
      />
      Enterado{total > 0 ? ` · ${total}` : ''}
    </button>
  );
}