import { useState } from 'react';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEditar } from '@/shared/auth/roles';
import { mensajeDeError } from '@/shared/lib/errores';
import { useGuardar } from '@/shared/post/bookmarks/useGuardar';
import { useEliminarHilo } from '@/features/forum/hooks/useHilos';
import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import EditarHiloModal from '@/features/forum/components/EditarHiloModal';

const MENSAJE_ELIMINAR =
  'Esta acción no se puede deshacer. Se eliminarán también sus imágenes, comentarios y votos.';

/**
 * Menú ⋯ de un hilo: guardar, editar, eliminar y reportar.
 * "Editar" solo aparece para el autor (lo decide usePostMenuItems).
 */
export default function HiloMenu({
  hilo,
  className,
  triggerClassName,
  onEliminado,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  // contenido ajeno: se elimina por moderación y pide el motivo
  const esAutor = puedeEditar(usuario, hilo.autor?.id);
  const guardarMut = useGuardar('hilo');
  const eliminarMut = useEliminarHilo();

  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState(null);
  const [reportando, setReportando] = useState(false);
  const [editando, setEditando] = useState(false);

  const items = usePostMenuItems({
    autorId: hilo.autor?.id,
    guardado: hilo.esta_guardado,
    onGuardar: () =>
      guardarMut.mutate({ id: hilo.id, guardar: !hilo.esta_guardado }),
    onEditar: () => setEditando(true),
    onEliminar: () => setConfirmandoEliminar(true),
    onReportar: () => setReportando(true),
    iconSize: 14,
  });

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  async function handleEliminar(moderacion = null) {
    setErrorEliminar(null);
    try {
      await eliminarMut.mutateAsync({ id: hilo.id, moderacion });
      setConfirmandoEliminar(false);
      onEliminado?.();
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, 'No se pudo eliminar el hilo.'));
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
        label='Más acciones del hilo'
        triggerClassName={triggerClassName}
      />

      {confirmandoEliminar && !esAutor && (
        <EliminarModeracionModal
          nombre='hilo'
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
          title='Eliminar hilo'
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
          tipoContenido='hilo'
          contenidoId={hilo.id}
          onReportado={onEliminado}
        />
      )}

      {editando && (
        <EditarHiloModal
          hiloId={hilo.id}
          onClose={() => setEditando(false)}
          onGuardado={() => setEditando(false)}
        />
      )}
    </div>
  );
}
