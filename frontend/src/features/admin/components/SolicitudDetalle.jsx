import Button from '@/shared/components/ui/Button';
import { descargarArchivo } from '@/shared/api/archivos.api';
import { formatearTamanio } from '@/shared/lib/archivos';
import { mensajeDeError } from '@/shared/lib/errores';
import { mostrarToast } from '@/shared/stores/toastStore';
import PanelResolucion from '@/features/admin/components/PanelResolucion';
import { useSolicitudAdmin } from '@/features/admin/hooks/useSolicitudesAdmin';
import {
  ESTADO_UI,
  ETIQUETA_TIPO,
  formatearFechaCargo,
  formatearFechaHora,
} from '@/features/cargos';

function Seccion({ titulo, children }) {
  return (
    <div className='mb-4'>
      <h3 className='mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
        {titulo}
      </h3>
      {children}
    </div>
  );
}

// Quiénes tienen hoy ese cargo en la carrera. Solo informa. Con muchos (p. ej.
// tutores) la lista se desplaza sola, sin alejar los botones de resolver.
function CargosVigentes({ cargos, solicitanteId }) {
  if (cargos.length === 0) {
    return (
      <p className='text-[12.5px] text-neutral-500'>
        Nadie tiene este cargo en la carrera.
      </p>
    );
  }
  return (
    <ul className='flex max-h-[180px] flex-col gap-1.5 overflow-y-auto'>
      {cargos.map((c) => (
        <li
          key={c.usuario_id}
          className='rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5'
        >
          <div className='flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px]'>
            <a
              href={`/admin/usuarios/${c.usuario_id}`}
              target='_blank'
              rel='noopener noreferrer'
              className='min-w-0 break-words text-neutral-200 hover:underline'
            >
              {c.nombre_completo || c.nombre_usuario || 'Usuario'}
              {c.nombre_completo && c.nombre_usuario && (
                <span className='text-neutral-500'> · @{c.nombre_usuario}</span>
              )}
            </a>
            {c.usuario_id === solicitanteId && (
              <span className='rounded-full bg-pink-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-pink-400'>
                Solicitante
              </span>
            )}
          </div>
          <p className='mt-0.5 text-[11.5px] text-neutral-500'>
            {c.cargo_cee && `${c.cargo_cee} · `}
            Hasta el {formatearFechaCargo(c.hasta)}
            {c.renovado_hasta &&
              ` · renovado hasta el ${formatearFechaCargo(c.renovado_hasta)}`}
          </p>
        </li>
      ))}
    </ul>
  );
}

// Contenido del detalle de una solicitud. Lo usan el modal de Solicitudes (si
// está pendiente, permite aprobarla o rechazarla) y el detalle del Historial.
export default function SolicitudDetalle({ id, onTerminar }) {
  const { data: s, isPending, isError, error, refetch } = useSolicitudAdmin(id);

  async function descargar(archivo) {
    try {
      await descargarArchivo(archivo);
    } catch (err) {
      mostrarToast(mensajeDeError(err, 'No se pudo descargar el archivo.'));
    }
  }

  const ui = s ? ESTADO_UI[s.estado] : null;

  return (
    <>
      {isPending && (
        <div className='flex items-center justify-center py-10 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-2xl' />
        </div>
      )}

      {isError && (
        <div className='flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>
            {mensajeDeError(error, 'No se pudo cargar la solicitud.')}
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

      {s && (
        <>
          <div className='mb-4 flex flex-wrap items-center gap-2'>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${ui?.clase ?? ''}`}
            >
              {ui?.etiqueta ?? s.estado}
            </span>
            <span className='text-[11.5px] text-neutral-500'>
              Enviada el {formatearFechaHora(s.creado_en)}
            </span>
            {s.es_propia && (
              <span className='rounded-full bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-semibold text-neutral-400'>
                Tuya
              </span>
            )}
            <Button
              size='sm'
              icon='ti-external-link'
              className='ml-auto'
              onClick={() =>
                window.open(
                  `/admin/usuarios/${s.solicitante.id}`,
                  '_blank',
                  'noopener',
                )
              }
            >
              Ver ficha
            </Button>
          </div>

          {s.cargo_cee && (
            <Seccion titulo='Cargo en el CEE'>
              <p className='break-words text-[13px] text-neutral-200'>
                {s.cargo_cee}
              </p>
            </Seccion>
          )}

          <Seccion titulo='Mensaje'>
            <p className='whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-200'>
              {s.mensaje}
            </p>
          </Seccion>

          <Seccion titulo='Respaldos'>
            {s.archivos.length > 0 ? (
              <div className='flex flex-wrap gap-1.5'>
                {s.archivos.map((a) => (
                  <button
                    key={a.id}
                    type='button'
                    onClick={() => descargar(a)}
                    className='inline-flex max-w-full items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11.5px] text-neutral-300 transition hover:bg-white/[0.06]'
                  >
                    <i className='ti ti-download text-[13px] text-neutral-500' />
                    <span className='truncate'>{a.nombre_archivo}</span>
                    {a.tamanio > 0 && (
                      <span className='text-neutral-600'>
                        {formatearTamanio(a.tamanio)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className='text-[12.5px] text-neutral-500'>
                {s.archivos_borrados_en
                  ? `Los respaldos se eliminaron el ${formatearFechaHora(s.archivos_borrados_en)}.`
                  : 'No adjuntó respaldos.'}
              </p>
            )}
          </Seccion>

          {s.cargos_vigentes && (
            <Seccion
              titulo={`Cargos vigentes de ${ETIQUETA_TIPO[s.tipo] ?? s.tipo} en esta carrera (${s.cargos_vigentes.length})`}
            >
              <CargosVigentes
                cargos={s.cargos_vigentes}
                solicitanteId={s.solicitante.id}
              />
            </Seccion>
          )}
          
          {s.vigencia_propuesta && (
            <Seccion titulo='Vigencia si se aprueba'>
              <p className='text-[13px] text-neutral-200'>
                Del {formatearFechaCargo(s.vigencia_propuesta.desde)} al{' '}
                {formatearFechaCargo(s.vigencia_propuesta.hasta)}
                {s.vigencia_propuesta.renovacion && (
                  <span className='text-neutral-500'> (renovación)</span>
                )}
              </p>
            </Seccion>
          )}

          {s.resuelta_en && (
            <Seccion titulo='Resolución'>
              <p className='text-[12.5px] text-neutral-400'>
                {formatearFechaHora(s.resuelta_en)}
                {s.resuelta_por?.nombre_usuario &&
                  ` · por @${s.resuelta_por.nombre_usuario}`}
              </p>
              {s.estado === 'rechazada' && s.motivo_rechazo && (
                <p className='mt-2 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12px] text-red-300'>
                  Motivo del rechazo: {s.motivo_rechazo}
                </p>
              )}
            </Seccion>
          )}
          {s.sanciones_vigentes?.suspension && (
            <p className='rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-300'>
              Tiene una suspensión{' '}
              {s.sanciones_vigentes.suspension.hasta
                ? `vigente hasta el ${formatearFechaHora(s.sanciones_vigentes.suspension.hasta)}`
                : 'permanente'}
              : no se puede aprobar.
            </p>
          )}
          {s.sanciones_vigentes?.restriccion && (
            <p className='rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[12.5px] text-amber-300'>
              Tiene una restricción vigente hasta el{' '}
              {formatearFechaHora(s.sanciones_vigentes.restriccion.hasta)}:
              mientras dure no podrá publicar anuncios aunque se apruebe el
              cargo.
            </p>
          )}
          {s.estado === 'pendiente' && (
            <PanelResolucion
              solicitud={s}
              onTerminar={onTerminar}
            />
          )}
        </>
      )}
    </>
  );
}