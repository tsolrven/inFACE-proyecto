import IconoPlay from '@/features/creative-space/components/IconoPlay';
import {
  useReproductorStore,
  pistaActual,
  crearPista,
} from '@/features/creative-space/store/reproductorStore';

//* Tarjeta de una canción suelta. El audio no suena aquí: se reproduce en el reproductor
//* fijo de abajo, que sigue sonando aunque la persona cambie de página.
export default function AudioAutenticado({
  archivo,
  titulo,
  obra = null,
  className = '',
}) {
  const actual = useReproductorStore(pistaActual);
  const reproduciendo = useReproductorStore((s) => s.reproduciendo);
  const reproducir = useReproductorStore((s) => s.reproducir);
  const alternar = useReproductorStore((s) => s.alternar);

  const esActual = actual?.archivoId === archivo.id;
  const sonando = esActual && reproduciendo;

  function alHacerClic() {
    if (esActual) alternar();
    else
      reproducir([
        crearPista({
          archivoId: archivo.id,
          titulo: titulo ?? archivo.nombre_archivo,
          obra,
        }),
      ]);
  }

  return (
    <div
      className={`flex items-center gap-3 rounded-[10px] border border-white/[0.07] bg-[#17171B] p-3 ${className}`}
    >
      <button
        type='button'
        onClick={alHacerClic}
        aria-label={sonando ? 'Pausar' : 'Reproducir'}
        className='flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-pink-500 text-[18px] text-white shadow-md transition-transform hover:scale-105 hover:bg-pink-400'
      >
        <IconoPlay pausa={sonando} />
      </button>
      <div className='min-w-0'>
        <div className='flex items-center gap-2 text-[13px] font-semibold text-neutral-100'>
          <i className='ti ti-music text-pink-400' />
          <span className='truncate'>{titulo ?? archivo.nombre_archivo}</span>
        </div>
      </div>
    </div>
  );
}