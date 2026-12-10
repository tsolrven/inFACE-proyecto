import { useEffect, useMemo } from 'react';
import { useForumFiltrosStore } from '@/features/forum/store/forumFiltrosStore';
import { useHilosFeed } from '@/features/forum/hooks/useHilos';
import { useCentinela } from '@/shared/hooks/useCentinela';
import ForumTopbar from '@/features/forum/components/ForumTopbar';
import HiloCard from '@/features/forum/components/HiloCard';
import { MODULOS } from '@/shared/config/modulos';
import { mensajeDeError } from '@/shared/lib/errores';

// `busqueda` (opcional): texto ya filtrado por useBusqueda
export default function ForumFeed({
  carreraId,
  hashtag = null,
  busqueda = '',
  permitirCrear = true,
}) {
  const filtrosStore = useForumFiltrosStore((s) => s.filtros);
  const alinearCarrera = useForumFiltrosStore((s) => s.alinearCarrera);

  // los filtros (ramo) pertenecen a una carrera: al cambiar de comunidad se
  // reinician para no arrastrar el ramo de otra carrera
  useEffect(() => {
    alinearCarrera(carreraId);
  }, [carreraId, alinearCarrera]);

  const filtros = useMemo(
    () => ({ ...filtrosStore, hashtag, busqueda, carrera_id: carreraId }),
    [filtrosStore, hashtag, busqueda, carreraId],
  );
  
  const {
    data,
    isPending,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useHilosFeed(filtros);

  const hilos = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages.at(-1)?.meta?.total;
  const centinelaRef = useCentinela({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  const hayOtrosFiltros = !!(filtros.ramo_id || filtros.estado);
  const etiquetaEstado = {
    resueltos: 'resueltos',
    sin_resolver: 'sin resolver',
  }[filtros.estado];
  // vacío cuando el único motivo son los filtros (ramo y/o estado)
  const tituloFiltros = etiquetaEstado
    ? `No hay hilos ${etiquetaEstado}${filtros.ramo_id ? ' en este ramo' : ''}`
    : 'No hay hilos con estos filtros';
  const textoVacio = busqueda
    ? {
      titulo: `Sin resultados para «${busqueda}»`,
      detalle: hayOtrosFiltros
        ? 'Prueba con otras palabras o quitando algún filtro.'
        : 'Prueba con otras palabras.',
    }
    : hashtag
    ? {
        titulo: `No hay hilos con #${hashtag}`,
        detalle: hayOtrosFiltros
          ? 'Prueba quitando algún filtro.'
          : 'Nadie ha usado este hashtag en el foro de esta carrera.',
      }
    : hayOtrosFiltros
      ? {
          titulo: tituloFiltros,
          detalle: 'Prueba quitando algún filtro.',
        }
      : {
          titulo: 'No hay hilos todavía',
          detalle:
            permitirCrear && carreraId
              ? 'Sé el primero en abrir una conversación.'
              : 'Aún no hay conversaciones en esta comunidad.',
        };

  // Sin scroll propio: lo desplaza la zona con scroll de la página.
  return (
    <div className='flex-1 p-4'>
      <div className='w-full'>
        <ForumTopbar
          carreraId={carreraId}
          permitirCrear={permitirCrear}
        />

        {error && (
          <div className='mb-3 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
            <span>{mensajeDeError(error, 'No se pudieron cargar los hilos.')}</span>
            <button
              type='button'
              onClick={() => refetch()}
              className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
            >
              Reintentar
            </button>
          </div>
        )}

        {isPending && (
          <div className='flex items-center justify-center py-16 text-neutral-600'>
            <i className='ti ti-loader-2 animate-spin text-2xl' />
          </div>
        )}

        {!isPending && !error && hilos.length === 0 && (
          <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
            <i
              className={`ti ${MODULOS.foro.icono} mb-3 block text-5xl text-neutral-700`}
            />
            <p className='text-sm font-semibold text-neutral-300'>
              {textoVacio.titulo}
            </p>
            <p className='mt-1.5 text-xs text-neutral-600'>
              {textoVacio.detalle}
            </p>
          </div>
        )}

        {hilos.map((hilo) => (
          <HiloCard
            key={hilo.id}
            hilo={hilo}
            filtrable
          />
        ))}

        <div
          ref={centinelaRef}
          className='h-1'
        />

        {isFetchingNextPage && (
          <div className='flex items-center justify-center py-4 text-neutral-600'>
            <i className='ti ti-loader-2 animate-spin text-xl' />
          </div>
        )}

        {!hasNextPage && hilos.length > 0 && (
          <p className='py-4 text-center text-[11.5px] text-neutral-700'>
            {busqueda
              ? `Llegaste al final — ${total} resultados`
              : `Llegaste al final — ${total} hilos en total`}
          </p>
        )}
      </div>
    </div>
  );
}
