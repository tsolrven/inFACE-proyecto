import { useEffect, useMemo } from 'react';
import { useCentinela } from '@/shared/hooks/useCentinela';
import { useFiltrosStore } from '@/features/materials/store/filtrosStore';
import { useApuntesFeed } from '@/features/materials/hooks/useApuntes';
import FeedTopbar from '@/features/materials/components/FeedTopbar';
import MaterialCard from '@/features/materials/components/MaterialCard';
import { MODULOS } from '@/shared/config/modulos';
import { mensajeDeError } from '@/shared/lib/errores';

// `busqueda` (opcional): texto ya filtrado por busquedaEfectiva
export default function MaterialFeed({
  carreraId,
  hashtag = null,
  busqueda = '',
  onAbrirSubida,
}) {
  const filtrosStore = useFiltrosStore((s) => s.filtros);
  const alinearCarrera = useFiltrosStore((s) => s.alinearCarrera);

  // los filtros (ramo) pertenecen a una carrera: al cambiar de comunidad se
  // reinician para no arrastrar el ramo de otra carrera
  useEffect(() => {
    alinearCarrera(carreraId);
  }, [carreraId, alinearCarrera]);

  const filtros = useMemo(
    () => ({ ...filtrosStore, hashtag, busqueda, carrera_id: carreraId }),
    [filtrosStore, hashtag, busqueda, carreraId],
  );

  const hayOtrosFiltros = !!(
    filtros.ramo_id ||
    filtros.categoria ||
    filtros.tipo_archivo
  );
  const textoVacio = busqueda
    ? {
      titulo: `Sin resultados para «${busqueda}»`,
      detalle: hayOtrosFiltros
        ? 'Prueba con otras palabras o quitando algún filtro.'
        : 'Prueba con otras palabras.',
    }
    : hashtag
    ? {
        titulo: `No hay materiales con #${hashtag}`,
        detalle: hayOtrosFiltros
          ? 'Prueba quitando algún filtro.'
          : 'Nadie ha usado este hashtag en materiales de esta carrera.',
      }
    : hayOtrosFiltros
      ? {
          titulo: 'No hay materiales con estos filtros',
          detalle: 'Prueba quitando algún filtro.',
        }
      : {
          titulo: 'No hay materiales todavía',
          detalle: onAbrirSubida
            ? 'Sé el primero en compartir algo con la comunidad.'
            : 'Aún no hay materiales compartidos en esta comunidad.',
        };

  const {
    data,
    isPending,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useApuntesFeed(filtros);

  const apuntes = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages.at(-1)?.meta?.total;

  const centinelaRef = useCentinela({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  // Sin scroll propio: lo desplaza la zona con scroll de la página.
  return (
    <div className='flex-1 p-4'>
      <FeedTopbar
        carreraId={carreraId}
        onAbrirSubida={onAbrirSubida}
      />

      {error && (
        <div className='mb-3 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>{mensajeDeError(error, 'No se pudieron cargar los materiales.')}</span>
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

      {!isPending && !error && apuntes.length === 0 && (
        <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
          <i
            className={`ti ${MODULOS.materiales.icono} mb-3 block text-5xl text-neutral-700`}
          />
          <p className='text-sm font-semibold text-neutral-300'>
            {textoVacio.titulo}
          </p>
          <p className='mt-1.5 text-xs text-neutral-600'>
            {textoVacio.detalle}
          </p>
        </div>
      )}

      {/* Las tarjetas de una fila se estiran al mismo alto. La separación
          vertical es el mb-3 de la tarjeta, que la grilla respeta al estirar. */}
      {/* @container: las 2 columnas dependen del ancho del feed, no de la
          pantalla (desde 820 px de feed) */}
      <div className='@container'>
        <div className='grid grid-cols-1 gap-x-3 @[820px]:grid-cols-2'>
          {apuntes.map((apunte) => (
            <MaterialCard
              key={apunte.id}
              apunte={apunte}
              filtrable
            />
          ))}
        </div>
      </div>

      <div
        ref={centinelaRef}
        className='h-1'
      />

      {isFetchingNextPage && (
        <div className='flex items-center justify-center py-4 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-xl' />
        </div>
      )}

      {!hasNextPage && apuntes.length > 0 && (
        <p className='py-4 text-center text-[11.5px] text-neutral-700'>
          {busqueda
            ? `Llegaste al final — ${total} resultados`
            : `Llegaste al final — ${total} materiales en total`}
        </p>
      )}
    </div>
  );
}
