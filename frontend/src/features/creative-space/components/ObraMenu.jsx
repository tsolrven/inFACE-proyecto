import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEditar } from '@/shared/auth/roles';
import { mensajeDeError } from '@/shared/lib/errores';
import { useGuardar } from '@/shared/post/bookmarks/useGuardar';
import { useEliminarObra } from '@/features/creative-space/hooks/useObras';
import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import { rutas } from '@/features/creative-space/utils/espacios';

const MENSAJE_ELIMINAR =
  'Esta acción no se puede deshacer. Se eliminarán también sus archivos, comentarios y votos.';

export default function ObraMenu({
  obra,
  className,
  triggerClassName,
  onEliminado,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  // contenido ajeno: se elimina por moderación y pide el motivo
  const esAutor = puedeEditar(usuario, obra.autor?.id);
  const guardarMut = useGuardar('obra');
  const eliminarMut = useEliminarObra();

  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState(null);
  const [reportando, setReportando] = useState(false);
  const navigate = useNavigate();

  const items = usePostMenuItems({
    autorId: obra.autor?.id,
    guardado: obra.esta_guardado,
    onGuardar: () =>
      guardarMut.mutate({ id: obra.id, guardar: !obra.esta_guardado }),
    onEditar: () => navigate(rutas.editar(obra.id)),
    onEliminar: () => setConfirmandoEliminar(true),
    onReportar: () => setReportando(true),
    iconSize: 14,
  });

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  async function handleEliminar(moderacion = null) {
    setErrorEliminar(null);
    try {
      await eliminarMut.mutateAsync({ id: obra.id, moderacion });
      setConfirmandoEliminar(false);
      onEliminado?.();
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, 'No se pudo eliminar la obra.'));
    }
  }

  function cancelarEliminar() {
    setConfirmandoEliminar(false);
    setErrorEliminar(null);
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={className}
    >
      <PostActionsMenu
        items={items}
        label='Más acciones de la obra'
        triggerClassName={triggerClassName}
      />

      {confirmandoEliminar && !esAutor && (
        <EliminarModeracionModal
          nombre='obra'
          mensaje={MENSAJE_ELIMINAR}
          eliminando={eliminarMut.isPending}
          error={errorEliminar}
          onEliminar={handleEliminar}
          onCancelar={cancelarEliminar}
        />
      )}

      {confirmandoEliminar && esAutor && (
        <ConfirmDialog
          open
          title='Eliminar obra'
          message={errorEliminar || MENSAJE_ELIMINAR}
          confirmLabel='Eliminar'
          danger
          loading={eliminarMut.isPending}
          onConfirm={() => handleEliminar()}
          onCancel={cancelarEliminar}
        />
      )}

      {reportando && (
        <ReportModal
          open
          onClose={() => setReportando(false)}
          tipoContenido='obra'
          contenidoId={obra.id}
          onReportado={onEliminado}
        />
      )}
    </div>
  );
}
