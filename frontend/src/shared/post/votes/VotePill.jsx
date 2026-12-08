import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEscribir } from '@/shared/auth/roles';

function FlechaVoto({ direccion, activo, className }) {
  const d =
    direccion === 'up'
      ? 'M9 20v-8h-3.586a1 1 0 0 1 -.707 -1.707l6.586 -6.586a1 1 0 0 1 1.414 0l6.586 6.586a1 1 0 0 1 -.707 1.707h-3.586v8a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z'
      : 'M9 4v8h-3.586a1 1 0 0 0 -.707 1.707l6.586 6.586a1 1 0 0 0 1.414 0l6.586 -6.586a1 1 0 0 0 -.707 -1.707h-3.586v-8a1 1 0 0 0 -1 -1h-4a1 1 0 0 0 -1 1z';

  return (
    <svg
      viewBox='0 0 24 24'
      className={className}
      fill={activo ? 'white' : 'none'}
      stroke='currentColor'
      strokeWidth={activo ? '0' : '2'}
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <path d={d} />
    </svg>
  );
}

// Paletas del voto activo (fondo y texto de la píldora) y del hover de cada
// flecha. El resto de los módulos usa la predeterminada.
const PALETAS = {
  predeterminado: {
    up: 'bg-[#FF6B35] text-white',
    down: 'bg-[#7B8CDE] text-white',
    hoverUp: 'enabled:hover:text-[#FFB340]',
    hoverDown: 'enabled:hover:text-[#5EC8F2]',
  },
  foro: {
    up: 'bg-[#10B981] text-[#0B0B0E]',
    down: 'bg-[#C66C91] text-[#0B0B0E]',
    hoverUp: 'enabled:hover:text-[#10B981]',
    hoverDown: 'enabled:hover:text-[#C66C91]',
  },
};

// colores: 'predeterminado' | 'foro' (ver PALETAS)
export default function VotePill({
  miVoto,
  votosNeto,
  onVotar,
  colores = 'predeterminado',
}) {
  const paleta = PALETAS[colores] ?? PALETAS.predeterminado;
  // el superadmin solo elimina: ve los votos pero no puede votar
  const puedeVotar = useAuthStore((s) => puedeEscribir(s.usuario));
  const titulo = puedeVotar ? undefined : 'El superadmin no puede votar';

  const colorClase =
    miVoto === 'up'
      ? paleta.up
      : miVoto === 'down'
        ? paleta.down
        : 'bg-white/[0.06] text-neutral-400';

  return (
    <div
      className={`flex items-center gap-1.5 rounded-full px-2 py-1 transition-colors ${colorClase}`}
    >
      <button
        type='button'
        disabled={!puedeVotar}
        title={titulo}
        onClick={(e) => onVotar(e, 'up')}
        className={`flex h-[20px] w-[20px] items-center justify-center transition-colors ${paleta.hoverUp} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <FlechaVoto
          direccion='up'
          activo={miVoto === 'up'}
          className={`h-4 w-4 ${miVoto ? 'text-white' : ''}`}
        />
      </button>
      <span
        className={`min-w-[10px] text-center text-xs font-bold leading-none ${
          miVoto ? 'text-white' : ''
        }`}
      >
        {votosNeto}
      </span>
      <button
        type='button'
        disabled={!puedeVotar}
        title={titulo}
        onClick={(e) => onVotar(e, 'down')}
        className={`flex h-[20px] w-[20px] items-center justify-center transition-colors ${paleta.hoverDown} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <FlechaVoto
          direccion='down'
          activo={miVoto === 'down'}
          className={`h-4 w-4 ${miVoto ? 'text-white' : ''}`}
        />
      </button>
    </div>
  );
}