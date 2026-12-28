import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEditar } from '@/shared/auth/roles';
import { mensajeDeError } from '@/shared/lib/errores';
import { useGuardar } from '@/shared/post/bookmarks/useGuardar';
import { useEliminarProducto } from '@/features/marketplace/hooks/useProductos';
import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import { rutas } from '@/features/marketplace/utils/catalogo';

const MENSAJE_ELIMINAR =
  'Esta acción no se puede deshacer. Se eliminarán también sus fotos y preguntas.';

export default function ProductoMenu({
  producto,
  className,
  triggerClassName,
  onEliminado,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  // contenido ajeno: se elimina por moderación y pide el motivo
  const esAutor = puedeEditar(usuario, producto.vendedor?.id);
  const guardarMut = useGuardar('producto');
  const eliminarMut = useEliminarProducto();

  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState(null);
  const [reportando, setReportando] = useState(false);
  const navigate = useNavigate();

  const items = usePostMenuItems({
    autorId: producto.vendedor?.id,
    guardado: producto.esta_guardado,
    onGuardar: () =>
      guardarMut.mutate({ id: producto.id, guardar: !producto.esta_guardado }),
    onEditar: () => navigate(rutas.editar(producto.id)),
    onEliminar: () => setConfirmandoEliminar(true),
    onReportar: () => setReportando(true),
    iconSize: 14,
  });

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  async function handleEliminar(moderacion = null) {
    setErrorEliminar(null);
    try {
      await eliminarMut.mutateAsync({ id: producto.id, moderacion });
      setConfirmandoEliminar(false);
      onEliminado?.();
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, 'No se pudo eliminar el producto.'));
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
        label='Más acciones del producto'
        triggerClassName={triggerClassName}
      />

      {confirmandoEliminar && !esAutor && (
        <EliminarModeracionModal
          nombre='producto'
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
          title='Eliminar producto'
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
          tipoContenido='producto'
          contenidoId={producto.id}
          onReportado={onEliminado}
        />
      )}
    </div>
  );
}
