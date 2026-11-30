import { Fragment, useState } from 'react';
import { useGuardados } from '@/shared/post/bookmarks/useGuardados';
import { useCentinela } from '@/shared/hooks/useCentinela';

// `busqueda` (opcional): texto ya filtrado por busquedaEfectiva; se aplica a
// la pestaña activa. `carreraId` (opcional): solo lo guardado de esa carrera.
// Sin ellos, el feed funciona igual que antes.
// `scrollPropio` (por defecto true): false cuando la página tiene su propia
// zona con scroll (foro, materiales, anuncios). Marketplace y Espacio
// creativo no lo pasan: siguen igual.
export default function GuardadosFeed({
  tipos,
  busqueda = '',
  carreraId = null,
  scrollPropio = true,
}) {
  const [valor, setValor] = useState(tipos[0].valor);
  const actual = tipos.find((t) => t.valor === valor) ?? tipos[0];

  const {
    data,
    isPending,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGuardados(actual.valor, {
    padre: actual.padre,
    busqueda,
    carreraId,
  });

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages.at(-1)?.meta?.total;

  const centinelaRef = useCentinela({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  return (
    <div className={`flex-1 p-4 ${scrollPropio ? 'overflow-y-auto' : ''}`}>
      <div className='mb-3 flex gap-1'>
        {tipos.map((t) => (
          <button
            key={t.valor}
            type='button'
            onClick={() => setValor(t.valor)}
            className={`flex items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs font-medium transition-colors ${
              actual.valor === t.valor
                ? 'border border-white/[0.07] bg-[#1E1E24] text-neutral-100'
                : 'text-neutral-500 hover:bg-white/[0.04] hover:text-neutral-200'
            }`}
          >
            <i className={`ti ${t.icono} text-sm`} /> {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className='mb-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          {error.message}
        </div>
      )}

      {isPending && (
        <div className='flex items-center justify-center py-16 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-2xl' />
        </div>
      )}

      {!isPending && !error && items.length === 0 && busqueda && (
        <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
          <i className='ti ti-search-off mb-3 block text-5xl text-neutral-700' />
          <p className='text-sm font-semibold text-neutral-300'>
            Sin resultados para «{busqueda}»
          </p>
          <p className='mt-1.5 text-xs text-neutral-600'>
            No hay {actual.plural} guardados que coincidan con tu búsqueda.
          </p>
        </div>
      )}

      {!isPending && !error && items.length === 0 && !busqueda && (
        <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
          <i className='ti ti-bookmark mb-3 block text-5xl text-neutral-700' />
          <p className='text-sm font-semibold text-neutral-300'>
            No tienes {actual.plural} guardados
            {carreraId ? ' en esta carrera' : ''}
          </p>
          <p className='mt-1.5 text-xs text-neutral-600'>
            Usa el ícono de marcador en cualquier {actual.singular} para
            guardarlo aquí.
          </p>
        </div>
      )}

      {items.map((item) => (
        <Fragment key={item.id}>{actual.renderItem(item)}</Fragment>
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

      {!hasNextPage && items.length > 0 && (
        <p className='py-4 text-center text-[11.5px] text-neutral-700'>
          {busqueda
            ? `Llegaste al final — ${total} resultados`
            : `Llegaste al final — ${total} guardados en total`}
        </p>
      )}
    </div>
  );
}
