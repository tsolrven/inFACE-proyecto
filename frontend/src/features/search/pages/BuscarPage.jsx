import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { buscarGlobal } from '@/features/search/api/search.api';
import ResultadoFila from '@/features/search/components/ResultadoFila';
import { GRUPOS } from '@/features/search/grupos';
import { mensajeDeError } from '@/shared/lib/errores';

const MIN = 2;
const ORDEN = Object.keys(GRUPOS);

const chip = (activo) =>
  `flex flex-shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${activo
    ? 'border-pink-500/40 bg-pink-500/10 text-pink-300'
    : 'border-white/[0.08] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
  }`;

// Qué flechas mostrar en una fila con scroll horizontal: solo hacia el lado
// donde quedan chips ocultos (misma lógica que DestacadosAnuncios)
function medirBordes(el) {
  return {
    izq: el.scrollLeft > 4,
    der: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
  };
}

export default function BuscarPage() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const pedida = params.get('categoria');
  const categoria = ORDEN.includes(pedida) ? pedida : 'todo';
  const valida = q.length >= MIN;
  const filaRef = useRef(null);
  const [bordes, setBordes] = useState({ izq: false, der: false });

  const resumen = useQuery({
    queryKey: ['buscar', 'resumen', q],
    queryFn: ({ signal }) => buscarGlobal({ q, categoria: 'todo', signal }),
    enabled: valida,
    staleTime: 30_000,
  });

  const lista = useInfiniteQuery({
    queryKey: ['buscar', 'lista', q, categoria],
    queryFn: ({ pageParam, signal }) =>
      buscarGlobal({ q, categoria, pagina: pageParam, signal }),
    initialPageParam: 1,
    getNextPageParam: (ultima) => {
      const grupo = ultima.grupos[ultima.categoria];
      return ultima.pagina * ultima.limite < (grupo?.total ?? 0)
        ? ultima.pagina + 1
        : undefined;
    },
    enabled: valida && categoria !== 'todo',
  });
  // Se vuelve a medir al cambiar el tamaño de la fila y cuando llegan los
  // totales (los números ensanchan los chips). ResizeObserver avisa una vez
  // al empezar a observar: esa es la medición inicial.
  useEffect(() => {
    const el = filaRef.current;
    if (!el) return;
    const observador = new ResizeObserver(() => setBordes(medirBordes(el)));
    observador.observe(el);
    return () => observador.disconnect();
  }, [valida, resumen.data]);

  function desplazarFila(sentido) {
    const el = filaRef.current;
    el?.scrollBy({ left: sentido * el.clientWidth * 0.8, behavior: 'smooth' });
  }

  function elegir(nueva) {
    const siguiente = new URLSearchParams(params);
    if (nueva === 'todo') siguiente.delete('categoria');
    else siguiente.set('categoria', nueva);
    setParams(siguiente);
  }

  const grupos = resumen.data?.grupos ?? {};
  const totalGeneral = ORDEN.reduce((s, g) => s + (grupos[g]?.total ?? 0), 0);

  return (
    <div className='flex-1 overflow-y-auto'>
      <div className='mx-auto w-full max-w-[860px] px-3 py-5 sm:px-5'>
        <h1 className='mb-1 text-[18px] font-bold text-neutral-100'>
          {valida ? (
            <>
              Resultados para <span className='text-pink-400'>«{q}»</span>
            </>
          ) : (
            'Buscar en InFACE'
          )}
        </h1>
        <p className='mb-4 text-[12.5px] text-neutral-500'>
          Personas, obras, proyectos, materiales, foro, anuncios y marketplace.
          Con # buscas por hashtag, por ejemplo #calculo.
        </p>

        {!valida && (
          <p className='rounded-[12px] border border-white/[0.07] p-6 text-center text-[13px] text-neutral-500'>
            Escribe al menos {MIN} letras en el buscador de arriba y pulsa Enter.
          </p>
        )}

        {valida && (
          <>
            <div className='relative -mx-3 mb-4 sm:mx-0'>
              <div
                ref={filaRef}
                onScroll={(e) => setBordes(medirBordes(e.currentTarget))}
                className='flex gap-2 overflow-x-auto scroll-smooth px-3 [scrollbar-width:none] sm:px-0 [&::-webkit-scrollbar]:hidden'
              >
                <button
                  type='button'
                  onClick={() => elegir('todo')}
                  className={chip(categoria === 'todo')}
                >
                  <i className='ti ti-search' /> Todo
                  {resumen.data && (
                    <span className='tabular-nums text-neutral-500'>
                      {totalGeneral}
                    </span>
                  )}
                </button>
                {ORDEN.map((g) => (
                  <button
                    key={g}
                    type='button'
                    onClick={() => elegir(g)}
                    className={chip(categoria === g)}
                  >
                    <i className={`ti ${GRUPOS[g].icono}`} />
                    {GRUPOS[g].etiqueta}
                    {resumen.data && (
                      <span className='tabular-nums text-neutral-500'>
                        {grupos[g]?.total ?? 0}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {bordes.izq && (
                <div className='pointer-events-none absolute inset-y-0 left-0 flex items-center bg-gradient-to-r from-neutral-950 via-neutral-950/90 to-transparent pr-6 pl-1 sm:pl-0'>
                  <button
                    type='button'
                    onClick={() => desplazarFila(-1)}
                    aria-label='Ver categorías anteriores'
                    className='pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white shadow-lg backdrop-blur-sm transition-colors hover:border-white/60 hover:bg-black/65'
                  >
                    <i className='ti ti-chevron-left text-[15px]' />
                  </button>
                </div>
              )}
              {bordes.der && (
                <div className='pointer-events-none absolute inset-y-0 right-0 flex items-center bg-gradient-to-l from-neutral-950 via-neutral-950/90 to-transparent pl-6 pr-1 sm:pr-0'>
                  <button
                    type='button'
                    onClick={() => desplazarFila(1)}
                    aria-label='Ver más categorías'
                    className='pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white shadow-lg backdrop-blur-sm transition-colors hover:border-white/60 hover:bg-black/65'
                  >
                    <i className='ti ti-chevron-right text-[15px]' />
                  </button>
                </div>
              )}
            </div>

            {categoria === 'todo' ? (
              <VistaTodo
                q={q}
                cargando={resumen.isPending}
                error={resumen.error}
                onReintentar={() => resumen.refetch()}
                grupos={grupos}
                totalGeneral={totalGeneral}
                alElegir={elegir}
              />
            ) : (
              <VistaGrupo
                q={q}
                grupo={categoria}
                consulta={lista}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Cargando() {
  return (
    <div className='flex items-center justify-center py-14 text-neutral-600'>
      <i className='ti ti-loader-2 animate-spin text-2xl' />
    </div>
  );
}

function SinResultados({ q }) {
  return (
    <div className='flex flex-col items-center rounded-[12px] border border-white/[0.07] px-6 py-12 text-center'>
      <i className='ti ti-search-off mb-3 text-4xl text-neutral-700' />
      <p className='text-[14px] font-semibold text-neutral-300'>
        No encontramos nada para «{q}»
      </p>
      <p className='mt-1 text-[12.5px] text-neutral-500'>
        Revisa la ortografía o prueba con otras palabras.
      </p>
    </div>
  );
}

function ErrorBusqueda({ error, onReintentar }) {
  return (
    <div className='flex items-center justify-between gap-3 rounded-[12px] border border-red-500/30 bg-red-500/10 p-4 text-[13px] text-red-400'>
      <span>{mensajeDeError(error, 'No se pudo buscar.')}</span>
      <button
        type='button'
        onClick={onReintentar}
        className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
      >
        Reintentar
      </button>
    </div>
  );
}

function VistaTodo({
  q,
  cargando,
  error,
  onReintentar,
  grupos,
  totalGeneral,
  alElegir,
}) {
  if (cargando) return <Cargando />;
  if (error)
    return (
      <ErrorBusqueda
        error={error}
        onReintentar={onReintentar}
      />
    );
  if (totalGeneral === 0) return <SinResultados q={q} />;

  return (
    <div className='flex flex-col gap-4'>
      {ORDEN.filter((g) => (grupos[g]?.items?.length ?? 0) > 0).map((g) => (
        <section
          key={g}
          className='rounded-[14px] border border-white/[0.07] bg-[#1A1A1F] p-2'
        >
          <div className='flex items-center justify-between px-3 py-2'>
            <h2 className='flex items-center gap-2 text-[13px] font-bold text-neutral-200'>
              <i className={`ti ${GRUPOS[g].icono} text-pink-400`} />
              {GRUPOS[g].etiqueta}
            </h2>
            <span className='text-[11.5px] text-neutral-600'>
              {grupos[g].total}{' '}
              {grupos[g].total === 1 ? 'resultado' : 'resultados'}
            </span>
          </div>
          {grupos[g].items.map((r) => (
            <ResultadoFila
              key={r.id}
              grupo={g}
              resultado={r}
              busqueda={q}
            />
          ))}
          {grupos[g].total > grupos[g].items.length && (
            <button
              type='button'
              onClick={() => alElegir(g)}
              className='w-full rounded-[10px] px-3 py-2 text-left text-[12.5px] font-semibold text-pink-400 transition hover:bg-white/[0.04]'
            >
              Ver todos los resultados de {GRUPOS[g].etiqueta.toLowerCase()}
            </button>
          )}
        </section>
      ))}
      {ORDEN.some((g) => grupos[g]?.error) && (
        <p className='text-[11.5px] text-amber-400'>
          Algunos resultados no se pudieron cargar. Vuelve a buscar en un momento.
        </p>
      )}
    </div>
  );
}

function VistaGrupo({ q, grupo, consulta }) {
  if (consulta.isPending) return <Cargando />;
  if (consulta.isError)
    return (
      <ErrorBusqueda
        error={consulta.error}
        onReintentar={() => consulta.refetch()}
      />
    );

  const items = consulta.data.pages.flatMap((p) => p.grupos[grupo]?.items ?? []);
  if (items.length === 0) return <SinResultados q={q} />;

  return (
    <section className='rounded-[14px] border border-white/[0.07] bg-[#1A1A1F] p-2'>
      {items.map((r) => (
        <ResultadoFila
          key={r.id}
          grupo={grupo}
          resultado={r}
          busqueda={q}
        />
      ))}
      {consulta.hasNextPage && (
        <button
          type='button'
          onClick={() => consulta.fetchNextPage()}
          disabled={consulta.isFetchingNextPage}
          className='w-full rounded-[10px] px-3 py-2.5 text-center text-[12.5px] font-semibold text-pink-400 transition hover:bg-white/[0.04] disabled:opacity-50'
        >
          {consulta.isFetchingNextPage ? 'Cargando…' : 'Ver más'}
        </button>
      )}
    </section>
  );
}