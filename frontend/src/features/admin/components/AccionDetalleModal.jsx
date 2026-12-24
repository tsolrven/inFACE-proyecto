import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import AutorPanel from '@/features/admin/components/AutorPanel';
import CopiaAlEliminar from '@/features/admin/components/CopiaAlEliminar';
import EncabezadoAccion from '@/features/admin/components/EncabezadoAccion';
import ReportesContenidoDetalle from '@/features/admin/components/ReportesContenidoDetalle';
import RevocarSancion from '@/features/admin/components/RevocarSancion';
import SolicitudDetalle from '@/features/admin/components/SolicitudDetalle';
import { useAccion } from '@/features/admin/hooks/useHistorial';
import SancionesHistorial from '@/shared/moderation/SancionesHistorial';
import { mensajeDeError } from '@/shared/lib/errores';
import { formatearFechaCargo } from '@/features/cargos';

const CAJA = 'rounded-xl border border-white/[0.06] bg-[#111114] p-3.5';

function Aviso({ children }) {
  return <p className='text-[12.5px] text-neutral-500'>{children}</p>;
}

function Dato({ etiqueta, children }) {
  return (
    <div>
      <p className='text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
        {etiqueta}
      </p>
      <p className='mt-0.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-neutral-200'>
        {children}
      </p>
    </div>
  );
}

// Contenido o comentario eliminado, y reportes cerrados sin eliminar.
function DetalleContenido({ accion }) {
  const { entidad_tipo: tipo, entidad_id: id, detalle, contexto } = accion;
  const copia =
    accion.tipo === 'reportes_cerrados' ? undefined : (detalle?.copia ?? null);

  if (contexto.tiene_reportes) {
    return (
      <ReportesContenidoDetalle
        tipo={tipo}
        id={id}
        decision={detalle?.reportes ?? null}
        copia={copia}
      />
    );
  }
  return (
    <>
      <section className={CAJA}>
        <p className='text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
          Contenido eliminado
        </p>
        <CopiaAlEliminar
          copia={copia}
          tipo={tipo}
        />
      </section>
      <AutorPanel
        autor={accion.afectado}
        referencia={{ tipo, id }}
      />
    </>
  );
}

function DetalleSancion({ accion }) {
  const { sancion } = accion.contexto;
  if (!sancion) return <Aviso>La sanción ya no existe.</Aviso>;
  return (
    <>
      <SancionesHistorial
        sanciones={[sancion]}
        acciones={(s) => (
          <RevocarSancion
            usuarioId={s.usuario_id}
            sancion={s}
          />
        )}
      />
      <AutorPanel
        autor={accion.afectado}
        titulo='Usuario'
      />
    </>
  );
}

function DetalleCargo({ accion }) {
  const { cargo } = accion.contexto;
  if (!cargo) return <Aviso>El cargo ya no existe.</Aviso>;
  return (
    <>
      <section className={`${CAJA} flex flex-col gap-3`}>
        <Dato etiqueta='Vigencia que tenía'>
          Del {formatearFechaCargo(cargo.desde)} al{' '}
          {formatearFechaCargo(cargo.hasta)}
        </Dato>
        <Dato etiqueta='Motivo de la revocación'>
          {cargo.motivo_revocacion || 'Sin motivo registrado'}
        </Dato>
      </section>
      <AutorPanel
        autor={accion.afectado}
        titulo='Usuario'
      />
    </>
  );
}

function DetalleFlair() {
  return (
    <Aviso>Los anuncios que lo usaban quedaron sin flair.</Aviso>
  );
}

function DetalleSolicitud({ accion }) {
  return <SolicitudDetalle id={accion.entidad_id} />;
}

const DETALLE_POR_TIPO = {
  contenido_eliminado: DetalleContenido,
  comentario_eliminado: DetalleContenido,
  reportes_cerrados: DetalleContenido,
  sancion_aplicada: DetalleSancion,
  sancion_revocada: DetalleSancion,
  cargo_revocado: DetalleCargo,
  solicitud_aprobada: DetalleSolicitud,
  solicitud_rechazada: DetalleSolicitud,
  flair_eliminado: DetalleFlair,
};

// Detalle de un registro del Historial: resumen común y cuerpo según el tipo.
export default function AccionDetalleModal({ id, onClose }) {
  const { data: accion, isPending, isError, error, refetch } = useAccion(id);
  const noExiste = error?.status === 404 || error?.status === 422;
  const Detalle = accion && DETALLE_POR_TIPO[accion.tipo];

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth='680px'
    >
      <ModalHeader
        title='Detalle del registro'
        onClose={onClose}
      />
      <ModalBody className='flex flex-col gap-5'>
        {isPending && (
          <div className='flex items-center justify-center py-12'>
            <i className='ti ti-loader-2 animate-spin text-2xl text-neutral-600' />
          </div>
        )}

        {isError && !accion && (
          <div className='flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
            {/* id inexistente o mal escrito (enlace roto): reintentar no
                cambia nada. Solo se ofrece si falló la conexión o el servidor */}
            {noExiste ? (
              <span>Este registro no existe o el enlace no es válido.</span>
            ) : (
              <>
                <span>
                  {mensajeDeError(error, 'No se pudo cargar el registro.')}
                </span>
                <button
                  type='button'
                  onClick={() => refetch()}
                  className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
                >
                  Reintentar
                </button>
              </>
            )}
          </div>
        )}
        
        {accion && (
          <>
            <section>
              <EncabezadoAccion
                accion={accion}
                completo
              />
            </section>
            {Detalle && <Detalle accion={accion} />}
          </>
        )}
      </ModalBody>
    </Modal>
  );
}