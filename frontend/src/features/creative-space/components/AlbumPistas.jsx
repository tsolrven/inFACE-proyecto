import IconoPlay from '@/features/creative-space/components/IconoPlay';
import { EmbedEnlace } from '@/features/creative-space/components/MediaObra';
import {
  useReproductorStore,
  pistaActual,
  crearPista,
} from '@/features/creative-space/store/reproductorStore';

export default function AlbumPistas({ obra = null, pistas = [], abierta, onAbrir }) {
  const actual = useReproductorStore(pistaActual);
  const reproduciendo = useReproductorStore((s) => s.reproduciendo);
  const reproducir = useReproductorStore((s) => s.reproducir);
  const alternar = useReproductorStore((s) => s.alternar);
  const fijarReproduciendo = useReproductorStore((s) => s.fijarReproduciendo);

  if (pistas.length === 0) return null;
  const hayReproducible = pistas.some((p) => p.archivo_id || p.enlace_url);
  const primera = pistas.find((p) => p.archivo_id || p.enlace_url);

  //* las pistas con audio subido van a la cola del reproductor fijo (siguen sonando al cambiar de página).
  //* Las que son enlaces (YouTube, Spotify...) se siguen viendo incrustadas en la página.
  const cola = pistas
    .filter((p) => p.archivo_id)
    .map((p) =>
      crearPista({ id: p.id, archivoId: p.archivo_id, titulo: p.titulo, obra }),
    );
  const colaActiva = !!actual && cola.some((c) => c.id === actual.id);

  function alElegirPista(p) {
    if (p.archivo_id) {
      onAbrir(null);
      if (actual?.id === p.id) alternar();
      else
        reproducir(
          cola,
          cola.findIndex((c) => c.id === p.id),
        );
      return;
    }
    //* un enlace incrustado no debe sonar a la vez que el reproductor
    fijarReproduciendo(false);
    onAbrir(abierta === p.id ? null : p.id);
  }

  function alPulsarPrincipal() {
    if (colaActiva) {
      alternar();
    } else if (primera?.archivo_id) {
      reproducir(cola, 0);
    } else if (primera) {
      alElegirPista(primera);
    }
  }

  return (
    <div>
      {hayReproducible && (
        <button
          type='button'
          onClick={alPulsarPrincipal}
          aria-label={
            colaActiva && reproduciendo ? 'Pausar álbum' : 'Reproducir álbum'
          }
          className='mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-pink-500 text-[26px] text-white shadow-lg transition-transform hover:scale-105 hover:bg-pink-400'
        >
          <IconoPlay
            pausa={colaActiva && reproduciendo}
            className='text-[24px]'
          />
        </button>
      )}

      <div className='mb-1 flex items-center gap-3 border-b border-white/[0.08] px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500'>
        <span className='w-5 text-center'>#</span>
        <span>Título</span>
      </div>
      <ol>
        {pistas.map((p, i) => {
          const activa = abierta === p.id || actual?.id === p.id;
          const sonando = actual?.id === p.id && reproduciendo;
          const reproducible = !!p.archivo_id || !!p.enlace_url;
          return (
            <li key={p.id}>
              <button
                type='button'
                disabled={!reproducible}
                onClick={() => alElegirPista(p)}
                className={`group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-white/[0.07] disabled:opacity-50 ${activa ? 'bg-white/[0.06]' : ''
                  }`}
              >
                <span className='flex w-5 justify-center text-[13px]'>
                  {activa ? (
                    <IconoPlay
                      pausa={sonando}
                      className='text-pink-400'
                    />
                  ) : (
                    <>
                      <span className='text-neutral-500 group-hover:hidden'>
                        {i + 1}
                      </span>
                      <IconoPlay className='hidden text-neutral-100 group-hover:block' />
                    </>
                  )}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-[14.5px] ${activa
                    ? 'font-semibold text-pink-400'
                    : 'font-medium text-neutral-100'
                    }`}
                >
                  {p.titulo}
                </span>
                {!reproducible && (
                  <i className='ti ti-music-off text-neutral-600' />
                )}
              </button>
              {abierta === p.id && !p.archivo_id && (
                <div className='px-3 pb-3 pt-1'>
                  <EmbedEnlace
                    enlace={p.enlace_url}
                    autoplay
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}