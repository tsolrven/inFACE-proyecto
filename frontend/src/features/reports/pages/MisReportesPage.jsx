import { useState } from 'react';
import {
  useMisReportes,
  useOcultarReporte,
} from '@/features/reports/hooks/useReportes';
import Pestanas from '@/shared/components/ui/Pestanas';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import { obtenerMotivo } from '@/shared/moderation/reportReasons';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import { moduloDeReporte } from '@/features/reports/utils/moduloReporte';
import EstadoReporte from '@/features/reports/components/EstadoReporte';

const PESTANAS = [
  { id: 'revision', label: 'En revisión', icono: 'ti-clock' },
  { id: 'historial', label: 'Historial', icono: 'ti-history' },
];

const VACIO = {
  revision: {
    icono: 'ti-clock',
    titulo: 'No tienes reportes en revisión',
    detalle: 'Cuando reportes un post o comentario, va a aparecer acá.',
  },
  historial: {
    icono: 'ti-history',
    titulo: 'Tu historial está vacío',
    detalle:
      'Los reportes que ya fueron revisados, o cuyo contenido se eliminó, van a aparecer acá.',
  },
};

// A quién iba dirigido el acoso (objetivo_acoso, desde el backend)
const OBJETIVO_ACOSO = {
  propio: 'hacia ti',
  tercero: 'hacia otra persona',
};

// Respuesta cuando nadie de moderación intervino (nota_resolucion vacía)
function queSinRevision({ eliminado_por, tipo_contenido }) {
  if (eliminado_por === 'autor') {
    return tipo_contenido === 'comentario'
      ? 'La persona autora eliminó el comentario antes de la revisión.'
      : 'La persona autora eliminó la publicación antes de la revisión.';
  }
  if (eliminado_por === 'arrastre') {
    return tipo_contenido === 'parrafo'
      ? 'El párrafo se eliminó junto con el capítulo o la obra donde estaba.'
      : 'El comentario se eliminó junto con la publicación donde estaba.';
  }
  return null;
}

// Fecha que importa en cada pestaña: en revisión, cuándo se reportó; en el
// historial, cuándo se cerró (si falta, la del reporte)
function fechaDe(reporte) {
  return reporte.estado === 'pendiente'
    ? reporte.creado_en
    : (reporte.revisado_en ?? reporte.creado_en);
}

export default function MisReportesPage() {
  const {
    data: reportes = [],
    isPending,
    isError,
    error,
    refetch,
  } = useMisReportes();
  const ocultar = useOcultarReporte();
  const [vista, setVista] = useState('revision');
  // reporte que se está por quitar del historial (abre la confirmación)
  const [aQuitar, setAQuitar] = useState(null);

  const porPestana = { revision: [], historial: [] };
  for (const r of reportes) {
    porPestana[r.estado === 'pendiente' ? 'revision' : 'historial'].push(r);
  }
  // historial: lo último que se cerró, arriba (en revisión ya viene por
  // fecha de reporte desde el backend)
  porPestana.historial.sort(
    (a, b) => new Date(fechaDe(b)) - new Date(fechaDe(a)),
  );
  const pestanas = PESTANAS.map((p) => ({
    ...p,
    contador: porPestana[p.id].length,
  }));
  const visibles = porPestana[vista];

  function confirmarQuitar() {
    ocultar.mutate(aQuitar.id, { onSettled: () => setAQuitar(null) });
  }

  return (
    <div className='mx-auto w-full max-w-[720px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>
        Mis reportes
      </h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Acá puedes hacer seguimiento a los reportes que has enviado y su estado
        actual.
      </p>

      {isError && (
        <div className='mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>{error?.message || 'No se pudieron cargar tus reportes.'}</span>
          <button
            type='button'
            onClick={() => refetch()}
            className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
          >
            Reintentar
          </button>
        </div>
      )}

      {ocultar.isError && (
        <div className='mb-4 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          {ocultar.error?.message || 'No se pudo quitar el reporte.'}
        </div>
      )}

      {isPending && (
        <div className='flex items-center justify-center py-16 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-2xl' />
        </div>
      )}

      {!isPending && !isError && (
        <>
          <div className='-mx-4 mb-4'>
            <Pestanas
              pestanas={pestanas}
              activa={vista}
              onCambiar={setVista}
            />
          </div>

          {visibles.length === 0 && (
            <div className='flex select-none flex-col items-center justify-center py-16 text-center'>
              <div className='mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.04] ring-1 ring-white/[0.06]'>
                <i
                  className={`ti ${VACIO[vista].icono} text-[26px] text-neutral-500`}
                />
              </div>
              <p className='text-sm font-semibold text-neutral-200'>
                {VACIO[vista].titulo}
              </p>
              <p className='mt-1.5 max-w-[320px] text-xs leading-relaxed text-neutral-500'>
                {VACIO[vista].detalle}
              </p>
            </div>
          )}

          {visibles.length > 0 && (
            <div className='flex flex-col gap-2'>
              {visibles.map((reporte) => (
                <TarjetaReporte
                  key={reporte.id}
                  reporte={reporte}
                  onQuitar={
                    reporte.estado === 'pendiente'
                      ? null
                      : () => setAQuitar(reporte)
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!aQuitar}
        title='Quitar del historial'
        message={
          'El reporte dejará de aparecer en tu historial.\nNo se elimina: el equipo de moderación lo conserva igual.'
        }
        confirmLabel='Quitar'
        loading={ocultar.isPending}
        onConfirm={confirmarQuitar}
        onCancel={() => setAQuitar(null)}
      />
    </div>
  );
}

// Tarjeta de un reporte: módulo y estado arriba, el contenido reportado
// completo, y el motivo con la fecha abajo. La flecha despliega el detalle
// que escribió quien reportó y, si está cerrado, la respuesta.
// onQuitar: solo en el historial (la X de la esquina).
function TarjetaReporte({ reporte, onQuitar }) {
  const [abierta, setAbierta] = useState(false);

  const modulo = moduloDeReporte(reporte);
  const motivo = obtenerMotivo(reporte.motivo);
  const objetivo = OBJETIVO_ACOSO[reporte.objetivo_acoso];
  const cerrado = reporte.estado !== 'pendiente';
  // con nota: la respuesta de moderación. Sin nota (lo eliminó el autor o cayó
  // con su publicación): una explicación de qué pasó.
  const deModeracion = cerrado && !!reporte.nota_resolucion;
  const respuesta = !cerrado
    ? null
    : deModeracion
      ? reporte.nota_resolucion
      : queSinRevision(reporte);
  const expandible = !!reporte.detalle || !!respuesta;

  return (
    <article className='rounded-[12px] border border-white/[0.06] bg-[#1E1E24] p-4'>
      <div className='mb-2.5 flex items-center justify-between gap-2'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span
            className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${modulo.clases}`}
          >
            <i className={`ti ${modulo.icono} text-[17px]`} />
          </span>
          <span className='truncate text-[13px] font-semibold text-neutral-200'>
            {modulo.esComentario && modulo.tipo
              ? `Comentario · ${modulo.label}`
              : modulo.label}
          </span>
        </div>
        <div className='flex flex-shrink-0 items-center gap-1.5'>
          <EstadoReporte estado={reporte.estado} />
          {onQuitar && (
            <button
              type='button'
              onClick={onQuitar}
              aria-label='Quitar del historial'
              title='Quitar del historial'
              className='flex h-7 w-7 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-white/[0.08] hover:text-neutral-200'
            >
              <i className='ti ti-x text-[15px]' />
            </button>
          )}
        </div>
      </div>

      {reporte.contenido_existe ? (
        <p
          className={`whitespace-pre-line break-words text-[14.5px] leading-snug text-neutral-100 ${modulo.esComentario ? 'font-medium' : 'font-bold'
            }`}
        >
          {reporte.contenido_preview || 'Sin vista previa disponible.'}
        </p>
      ) : reporte.contenido_preview ? (
        // publicación eliminada: el título que quedó guardado, atenuado
        <p className='break-words text-[14.5px] font-bold leading-snug text-neutral-500'>
          {reporte.contenido_preview}
        </p>
      ) : (
        <p className='text-[13px] italic text-neutral-600'>
          El contenido ya no está disponible
        </p>
      )}

      <div className='mt-2.5 flex items-center justify-between gap-3'>
        <p className='min-w-0 text-[12px] text-neutral-500'>
          Motivo del reporte:{' '}
          <span className='font-medium text-neutral-300'>
            {motivo?.label ?? reporte.motivo}
            {objetivo && ` · ${objetivo}`}
          </span>
        </p>
        <div className='flex flex-shrink-0 items-center gap-1.5 text-[11px] text-neutral-600'>
          {cerrado ? 'Cerrado' : 'Reportado'}{' '}
          {formatearTiempoRelativo(fechaDe(reporte))}
          {expandible && (
            <button
              type='button'
              onClick={() => setAbierta((v) => !v)}
              aria-expanded={abierta}
              aria-label={abierta ? 'Ocultar detalle' : 'Ver detalle'}
              className='flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-neutral-100'
            >
              <i
                className={`ti ti-chevron-down text-[16px] transition-transform duration-200 ${abierta ? 'rotate-180' : ''
                  }`}
              />
            </button>
          )}
        </div>
      </div>

      {expandible && (
        <div
          className={`grid transition-[grid-template-rows] duration-200 ease-out ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
            }`}
        >
          <div className='overflow-hidden'>
            <div className='mt-3 flex flex-col gap-3 border-t border-white/[0.06] pt-3'>
              {reporte.detalle && (
                <Bloque titulo='Tu detalle'>{reporte.detalle}</Bloque>
              )}
              {respuesta && (
                <Bloque
                  titulo={deModeracion ? 'Respuesta de moderación' : 'Qué pasó'}
                >
                  {respuesta}
                </Bloque>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function Bloque({ titulo, children }) {
  return (
    <div>
      <p className='mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-neutral-500'>
        {titulo}
      </p>
      <p className='whitespace-pre-line break-words text-[13px] leading-relaxed text-neutral-300'>
        {children}
      </p>
    </div>
  );
}