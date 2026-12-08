import { useState } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import GaleriaImagenes from '@/shared/post/images/GaleriaImagenes';
import { mensajeDeError } from '@/shared/lib/errores';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import {
  listarSugerenciasAdmin,
  cambiarEstadoSugerencia,
} from '@/features/admin/api/sugerencias.api';

const FILTROS = [
  { id: 'nueva', label: 'Nuevas' },
  { id: 'revisada', label: 'Revisadas' },
  { id: null, label: 'Todas' },
];

const TIPOS = {
  idea: { label: 'Idea', icono: 'ti-bulb', clases: 'text-amber-400' },
  problema: { label: 'Problema', icono: 'ti-bug', clases: 'text-red-400' },
  otro: { label: 'Comentario', icono: 'ti-message-circle', clases: 'text-sky-400' },
};

export default function SugerenciasAdminPage() {
  const [estado, setEstado] = useState('nueva');
  const queryClient = useQueryClient();

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['admin', 'sugerencias', estado],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listarSugerenciasAdmin({ estado: estado ?? undefined, pagina: pageParam, signal }),
    getNextPageParam: (ultima) =>
      ultima.meta?.hasNext ? ultima.meta.page + 1 : undefined,
    staleTime: 0,
  });

  const cambiar = useMutation({
    mutationFn: ({ id, nuevo }) => cambiarEstadoSugerencia(id, nuevo),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['admin', 'sugerencias'] }),
  });

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.meta?.total ?? 0;

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>Sugerencias</h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Ideas, problemas y comentarios que envían las personas. Márcalas como
        revisadas cuando las hayas leído.
      </p>

      <div className='mb-4 flex flex-wrap items-center gap-1.5'>
        {FILTROS.map((f) => (
          <button
            key={f.label}
            type='button'
            aria-pressed={estado === f.id}
            onClick={() => setEstado(f.id)}
            className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${estado === f.id
              ? 'border-pink-500 bg-pink-500/10 text-pink-400'
              : 'border-white/[0.07] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
              }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isError && (
        <div className='mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>{mensajeDeError(error, 'No se pudieron cargar las sugerencias.')}</span>
          <button type='button' onClick={() => refetch()} className='font-semibold hover:underline'>
            Reintentar
          </button>
        </div>
      )}
      {cambiar.isError && (
        <p className='mb-3 text-[12.5px] text-red-400'>
          {mensajeDeError(cambiar.error, 'No se pudo actualizar la sugerencia.')}
        </p>
      )}

      {isPending && (
        <div className='flex items-center justify-center py-16 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-2xl' />
        </div>
      )}

      {!isPending && !isError && items.length === 0 && (
        <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
          <i className='ti ti-mood-smile mb-3 block text-5xl text-neutral-700' />
          <p className='text-sm font-semibold text-neutral-300'>
            {estado === 'nueva' ? 'No hay sugerencias nuevas' : 'No hay sugerencias'}
          </p>
        </div>
      )}

      {items.length > 0 && (
        <>
          <p className='mb-2.5 text-[11.5px] text-neutral-500'>
            {total} sugerencia{total === 1 ? '' : 's'}
          </p>
          <ul className='flex flex-col gap-2.5'>
            {items.map((s) => {
              const t = TIPOS[s.tipo] ?? TIPOS.otro;
              const revisada = s.estado === 'revisada';
              return (
                <li
                  key={s.id}
                  className='rounded-[12px] border border-white/[0.06] bg-[#1E1E24] p-4'
                >
                  <div className='mb-1.5 flex items-center gap-2'>
                    <i className={`ti ${t.icono} text-[14px] ${t.clases}`} />
                    <span className='text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
                      {t.label}
                    </span>
                    {revisada && (
                      <span className='rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-400'>
                        Revisada
                      </span>
                    )}
                  </div>
                  <p className='whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-100'>
                    {s.mensaje}
                  </p>
                  {s.archivos?.length > 0 && (
                    <div className='mt-3'>
                      <GaleriaImagenes archivos={s.archivos} />
                    </div>
                  )}
                  <div className='mt-2.5 flex flex-wrap items-center justify-between gap-2'>
                    <p className='text-[11.5px] text-neutral-500'>
                      <span className='font-medium text-neutral-300'>
                        {s.autor.nombre_usuario ? `u/${s.autor.nombre_usuario}` : s.autor.correo}
                      </span>
                      {s.autor.nombre_usuario && ` · ${s.autor.correo}`}
                      {` · ${formatearTiempoRelativo(s.creado_en)}`}
                    </p>
                    <button
                      type='button'
                      disabled={cambiar.isPending}
                      onClick={() =>
                        cambiar.mutate({ id: s.id, nuevo: revisada ? 'nueva' : 'revisada' })
                      }
                      className='rounded-[8px] border border-white/[0.08] px-2.5 py-1 text-[11.5px] font-medium text-neutral-400 transition hover:border-white/[0.2] hover:text-neutral-100 disabled:opacity-50'
                    >
                      {revisada ? 'Marcar como nueva' : 'Marcar como revisada'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {hasNextPage && (
            <button
              type='button'
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className='mt-4 w-full rounded-[10px] border border-white/[0.07] py-2 text-[12.5px] font-semibold text-pink-400 transition hover:bg-white/[0.04] disabled:opacity-50'
            >
              {isFetchingNextPage ? 'Cargando…' : 'Ver más'}
            </button>
          )}
        </>
      )}
    </div>
  );
}