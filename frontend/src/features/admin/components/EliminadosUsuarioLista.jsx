import Button from '@/shared/components/ui/Button';
import FilaAccion from '@/features/admin/components/FilaAccion';
import { useHistorial } from '@/features/admin/hooks/useHistorial';
import { mensajeDeError } from '@/shared/lib/errores';

// Lo que la moderación le eliminó a esta persona, con o sin reportes. Son los
// mismos registros del Historial: el contador de la ficha cuenta estos.
export default function EliminadosUsuarioLista({ usuarioId, onAbrir }) {
  const {
    data,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useHistorial({ grupo: 'eliminaciones', afectado: usuarioId });

  // paginación por offset: se quitan repetidos por id (como en el Historial)
  const acciones = [
    ...new Map(
      (data?.pages.flatMap((p) => p.items) ?? []).map((a) => [a.id, a]),
    ).values(),
  ];

  if (isPending) {
    return (
      <div className='flex items-center justify-center py-10 text-neutral-600'>
        <i className='ti ti-loader-2 animate-spin text-2xl' />
      </div>
    );
  }

  if (isError) {
    return (
      <div className='flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
        <span>
          {mensajeDeError(error, 'No se pudieron cargar las eliminaciones.')}
        </span>
        <button
          type='button'
          onClick={() => refetch()}
          className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (acciones.length === 0) {
    return (
      <p className='rounded-xl border border-white/[0.06] bg-[#111114] px-4 py-8 text-center text-[12.5px] text-neutral-500'>
        La moderación no le ha eliminado contenido.
      </p>
    );
  }

  return (
    <div className='flex flex-col gap-2.5'>
      {acciones.map((accion) => (
        <FilaAccion
          key={accion.id}
          accion={accion}
          onAbrir={() => onAbrir(accion.id)}
        />
      ))}
      {hasNextPage && (
        <div className='mt-1.5 flex justify-center'>
          <Button
            variant='secondary'
            loading={isFetchingNextPage}
            onClick={() => fetchNextPage()}
          >
            Ver más
          </Button>
        </div>
      )}
    </div>
  );
}