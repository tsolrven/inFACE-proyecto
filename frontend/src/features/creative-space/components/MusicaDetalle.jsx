import { useState } from 'react';
import { Link } from 'react-router-dom';
import ImagenObra from '@/features/creative-space/components/ImagenObra';
import AlbumPistas from '@/features/creative-space/components/AlbumPistas';
import MarkdownView from '@/shared/markdown/MarkdownView';
import InsigniaBorrador from '@/features/creative-space/components/InsigniaBorrador';
import Mascota from '@/shared/mascota/Mascota';
import IconoPlay from '@/features/creative-space/components/IconoPlay';
import { EmbedEnlace } from '@/features/creative-space/components/MediaObra';
import {
  useReproductorStore,
  pistaActual,
  crearPista,
} from '@/features/creative-space/store/reproductorStore';
import {
  useColorPortada,
  COLOR_BASE,
  rgba,
} from '@/features/creative-space/hooks/useColorPortada';
import { parsearEnlace } from '@/features/creative-space/utils/embed';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';

export default function MusicaDetalle({ obra, cargando = false }) {
  const esAlbum = obra.tipo === 'album';
  const [abierta, setAbierta] = useState(null);
  const pistas = obra.pistas ?? [];
  const miniatura = obra.enlace_url
    ? (parsearEnlace(obra.enlace_url)?.miniatura ?? null)
    : null;
  const nombre = obra.autor?.nombre_usuario;

  //* el fondo toma el color de la portada
  const color = useColorPortada(obra.portada_id, miniatura) ?? COLOR_BASE;

  //* canción suelta con audio subido: botón grande de play en la vista
  const audio = esAlbum
    ? null
    : (obra.archivos ?? []).find((a) => a.tipo_mime?.startsWith('audio/'));
  const actual = useReproductorStore(pistaActual);
  const reproduciendo = useReproductorStore((s) => s.reproduciendo);
  const reproducir = useReproductorStore((s) => s.reproducir);
  const alternar = useReproductorStore((s) => s.alternar);
  const esActual = !!audio && actual?.archivoId === audio.id;
  const sonando = esActual && reproduciendo;

  function alPulsarPlay() {
    if (esActual) alternar();
    else
      reproducir([
        crearPista({ archivoId: audio.id, titulo: obra.titulo, obra }),
      ]);
  }

  return (
    <div className='mb-4'>
      <div
        className='-mx-4 -mt-5 mb-5 px-4 pb-6 pt-8 sm:-mx-6 sm:px-6'
        style={{
          background: `linear-gradient(180deg, ${rgba(color, 0.55)} 0%, ${rgba(color, 0.2)} 55%, rgba(26,26,31,0) 100%)`,
        }}
      >
        <div className='flex flex-col items-center gap-5 sm:flex-row sm:items-end'>
          <ImagenObra
            archivoId={obra.portada_id}
            fallbackSrc={miniatura}
            icono={esAlbum ? 'ti-disc' : 'ti-music'}
            alt={`Portada de ${obra.titulo}`}
            className='aspect-square w-[180px] flex-shrink-0 rounded-[6px] bg-[#282830] shadow-[0_12px_40px_rgba(0,0,0,0.55)] sm:w-[232px]'
          />
          <div className='min-w-0 flex-1 text-center sm:text-left'>
            <div className='mb-1 flex items-center justify-center gap-2 sm:justify-start'>
              <span className='text-[12px] font-bold'>
                {esAlbum ? 'Álbum' : 'Canción'}
              </span>
              {obra.borrador && <InsigniaBorrador />}
            </div>
            <h2 className='mb-3 break-words text-[30px] font-extrabold leading-[1.05] tracking-tight text-neutral-50 sm:text-[46px]'>
              {obra.titulo}
            </h2>
            {obra.descripcion && !obra.descripcion_truncada && (
              <div className='mb-3 text-left text-neutral-300'>
                <MarkdownView contenido={obra.descripcion} />
              </div>
            )}
            <div className='flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[13px] text-neutral-300 sm:justify-start'>
              <Link
                to={`/perfil/usuario/${nombre}`}
                className='flex items-center gap-1.5 font-bold text-neutral-100 hover:underline'
              >
                <span className='h-6 w-6 overflow-hidden rounded-full border border-pink-500/30 bg-pink-500/10'>
                  <Mascota
                    cara
                    avatar={obra.autor?.avatar}
                    carrera={obra.autor?.carrera}
                    className='h-full w-full'
                  />
                </span>
                u/{nombre}
              </Link>
              <span className='text-neutral-500'>•</span>
              <span>{formatearTiempoRelativo(obra.creado_en)}</span>
              {esAlbum && (
                <>
                  <span className='text-neutral-500'>•</span>
                  <span>
                    {obra.pistas_count}{' '}
                    {obra.pistas_count === 1 ? 'canción' : 'canciones'}
                  </span>
                </>
              )}
            </div>
            {audio && (
              <button
                type='button'
                onClick={alPulsarPlay}
                aria-label={sonando ? 'Pausar' : 'Reproducir'}
                className='mt-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-pink-500 text-[26px] text-white shadow-lg transition-transform hover:scale-105 hover:bg-pink-400'
              >
                <IconoPlay pausa={sonando} />
              </button>
            )}
          </div>
        </div>
      </div>

      {!esAlbum && obra.enlace_url && (
        <div className='mb-4'>
          <EmbedEnlace enlace={obra.enlace_url} />
        </div>
      )}

      {esAlbum &&
        (cargando ? (
          <p className='flex items-center gap-2 text-[12px] text-neutral-600'>
            <i className='ti ti-loader-2 animate-spin' /> Cargando canciones...
          </p>
        ) : (
          <AlbumPistas
            obra={obra}
            pistas={pistas}
            abierta={abierta}
            onAbrir={setAbierta}
          />
        ))}
    </div>
  );
}