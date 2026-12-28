import Modal, { ModalHeader } from '@/shared/components/ui/Modal';
import HiloFormModal from '@/features/forum/components/HiloFormModal';
import { useHilo } from '@/features/forum/hooks/useHilos';
import { useAuthStore } from '@/shared/auth/authStore';

// Carga el hilo COMPLETO y recién entonces muestra el formulario. En la lista el
// contenido viene recortado (contenido_truncado): editar sobre ese dato y
// guardar borraría el resto del texto.
export default function EditarHiloModal({ hiloId, onClose, onGuardado }) {
  const usuario = useAuthStore((s) => s.usuario);
  const { data: hilo, isPlaceholderData, error } = useHilo(hiloId);

  if (hilo && !isPlaceholderData) {
    return (
      <HiloFormModal
        hilo={hilo}
        // sin carrera propia (personal institucional): la del ramo del hilo
        carreraId={usuario?.carrera_id ?? hilo.ramo?.carrera_ids?.[0]}
        onClose={onClose}
        onGuardado={onGuardado}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth='680px'
    >
      <ModalHeader onClose={onClose}>
        <span className='text-[15px] font-semibold text-neutral-100'>
          Editar hilo
        </span>
      </ModalHeader>
      {error ? (
        <div className='p-8 text-center text-sm text-red-400'>
          {error.message}
        </div>
      ) : (
        <div className='flex items-center justify-center py-16 text-neutral-600'>
          <i className='ti ti-loader-2 animate-spin text-2xl' />
        </div>
      )}
    </Modal>
  );
}
