import Button from '@/shared/components/ui/Button';
import { mensajeDeError } from '@/shared/lib/errores';

// Carga, error, vacío y «Ver más» de una lista paginada (useInfiniteQuery).
//   consulta: resultado de la consulta
//   items:    filas ya aplanadas (y sin repetidos, si hace falta)
//   total:    texto sobre la lista («3 acciones registradas»)
//   vacio:    { titulo, detalle? }
//   error:    texto si falla la carga
//   children: (item) => fila
export default function ListaPaginada({
  consulta,
  items,
  total,
  vacio,
  error,
  children,
}) {
  const { isPending, isError, refetch, hasNextPage, fetchNextPage } = consulta;

  return (
    <>
      {isError && (
        <div className='mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>{mensajeDeError(consulta.error, error)}</span>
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

      {!isPending && !isError && items.length === 0 && (
        <div className='flex select-none flex-col items-center justify-center py-16 text-center'>
          <i className='ti ti-mood-empty mb-3 block text-5xl text-neutral-700' />
          <p className='text-sm font-semibold text-neutral-300'>
            {vacio.titulo}
          </p>
          {vacio.detalle && (
            <p className='mt-1.5 text-xs text-neutral-600'>{vacio.detalle}</p>
          )}
        </div>
      )}

      {items.length > 0 && (
        <>
          <p className='mb-2.5 text-[11.5px] text-neutral-500'>{total}</p>
          <ul className='flex flex-col gap-2.5'>
            {items.map((item) => (
              <li key={item.clave ?? item.id}>{children(item)}</li>
            ))}
          </ul>
          {hasNextPage && (
            <div className='mt-4 flex justify-center'>
              <Button
                variant='secondary'
                loading={consulta.isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                Ver más
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}