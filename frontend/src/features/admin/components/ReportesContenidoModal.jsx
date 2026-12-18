import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import ReportesContenidoDetalle from '@/features/admin/components/ReportesContenidoDetalle';
import { ETIQUETA_TIPO } from '@/shared/moderation/reportUi';

// Detalle de los reportes de un contenido, con el panel para cerrarlos.
export default function ReportesContenidoModal({ tipo, id, onClose }) {
  return (
    <Modal
      open
      onClose={onClose}
      maxWidth='680px'
    >
      <ModalHeader
        title={`Reportes · ${ETIQUETA_TIPO[tipo] ?? tipo}`}
        onClose={onClose}
      />
      <ModalBody className='flex flex-col gap-5'>
        <ReportesContenidoDetalle
          tipo={tipo}
          id={id}
          onCerrado={onClose}
        />
      </ModalBody>
    </Modal>
  );
}