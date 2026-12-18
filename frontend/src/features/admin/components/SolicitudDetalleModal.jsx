import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import SolicitudDetalle from '@/features/admin/components/SolicitudDetalle';
import { useSolicitudAdmin } from '@/features/admin/hooks/useSolicitudesAdmin';
import { ETIQUETA_TIPO } from '@/features/cargos';

// Detalle de una solicitud; si está pendiente, permite aprobarla o rechazarla.
export default function SolicitudDetalleModal({ id, onClose }) {
  // misma consulta que SolicitudDetalle (no se pide dos veces): solo el título
  const { data: s } = useSolicitudAdmin(id);
  const nombre = s
    ? s.solicitante.nombre_completo || s.solicitante.nombre_usuario || 'Usuario'
    : '';

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth='560px'
    >
      <ModalHeader
        title={
          s
            ? `${ETIQUETA_TIPO[s.tipo] ?? s.tipo} · ${s.carrera.nombre}`
            : 'Solicitud de cargo'
        }
        subtitle={
          s
            ? `${nombre}${s.solicitante.nombre_usuario ? ` (@${s.solicitante.nombre_usuario})` : ''}`
            : undefined
        }
        onClose={onClose}
      />
      <ModalBody>
        <SolicitudDetalle
          id={id}
          onTerminar={onClose}
        />
      </ModalBody>
    </Modal>
  );
}