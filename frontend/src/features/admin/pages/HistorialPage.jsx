import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/shared/components/ui/Button';
import { mensajeDeError } from '@/shared/lib/errores';
import AccionDetalleModal from '@/features/admin/components/AccionDetalleModal';
import EncabezadoAccion from '@/features/admin/components/EncabezadoAccion';
import { useHistorial } from '@/features/admin/hooks/useHistorial';
import { TIPOS_HISTORIAL } from '@/features/admin/utils/historialUi';

const TIPOS = Object.keys(TIPOS_HISTORIAL);

export default function HistorialPage() {
  const [tipo, setTipo] = useState(null);
  // el registro abierto va en la URL (?accion=<id>): se puede enlazar, y al
  // volver de «Ver contenido» se abre de nuevo
  const [searchParams, setSearchParams] = useSearchParams();
  const abierto = searchParams.get('accion');

  function abrir(id) {
    setSearchParams((params) => {
      params.set('accion', id);
      return params;
    });
  }

  function cerrar() {
    setSearchParams(
      (params) => {
        params.delete('accion');
        return params;
      },
      { replace: true },
    );
  }

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useHistorial({ tipo });

  // Paginación por offset: si entra una acción nueva con la página abierta,
  // «Ver más» repite la última de la página anterior. Se quitan por id.
  const acciones = [
    ...new Map(
      (data?.pages.flatMap((p) => p.items) ?? []).map((a) => [a.id, a]),
    ).values(),
  ];
  const total = data?.pages[0]?.meta?.total ?? 0;

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>Historial</h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Decisiones de moderación: quién las tomó y cuándo. Selecciona una para
        ver su detalle. Solo lo ven los administradores.
      </p>

      <div className='mb-4 flex flex-wrap items-center gap-1.5'>
        {[null, ...TIPOS].map((t) => (
          <button
            key={t ?? 'todos'}
            type='button'
            aria-pressed={tipo === t}
            onClick={() => setTipo(t)}
            className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${tipo === t
                ? 'border-pink-500 bg-pink-500/10 text-pink-400'
                : 'border-white/[0.07] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
              }`}
          >
            {t ? TIPOS_HISTORIAL[t].chip : 'Todas'}
          </button>
        ))}
      </div>

      {isError && (
        <div className='mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>
            {mensajeDeError(error, 'No se pudo cargar el historial.')}
          </span>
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

      {!isPending && !isError && acciones.length === 0 && (
        <div className='flex flex-col items-center justify-center py-16 text-center select-none'>
          <i className='ti ti-mood-empty mb-3 block text-5xl text-neutral-700' />
          <p className='text-sm font-semibold text-neutral-300'>
            {tipo
              ? 'No hay acciones de este tipo'
              : 'Todavía no hay acciones registradas'}
          </p>
          {!tipo && (
            <p className='mt-1.5 text-xs text-neutral-600'>
              Las sanciones, cierres de reportes y eliminaciones por moderación
              aparecerán acá.
            </p>
          )}
        </div>
      )}

      {acciones.length > 0 && (
        <>
          <p className='mb-2.5 text-[11.5px] text-neutral-500'>
            {total} {total === 1 ? 'acción registrada' : 'acciones registradas'}
          </p>
          <ul className='flex flex-col gap-2.5'>
            {acciones.map((accion) => (
              <li key={accion.id}>
                <button
                  type='button'
                  onClick={() => abrir(accion.id)}
                  className='w-full rounded-[12px] border border-white/[0.06] bg-[#1E1E24] p-4 text-left transition-colors hover:border-white/[0.16]'
                >
                  <EncabezadoAccion accion={accion} />
                </button>
              </li>
            ))}
          </ul>

          {hasNextPage && (
            <div className='mt-4 flex justify-center'>
              <Button
                variant='secondary'
                loading={isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                Ver más
              </Button>
            </div>
          )}
        </>
      )}
      {abierto && (
        <AccionDetalleModal
          key={abierto}
          id={abierto}
          onClose={cerrar}
        />
      )}
    </div>
  );
}