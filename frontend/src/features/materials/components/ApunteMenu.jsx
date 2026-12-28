import { useState } from 'react';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEditar } from '@/shared/auth/roles';
import { mensajeDeError } from '@/shared/lib/errores';
import { useGuardar } from '@/shared/post/bookmarks/useGuardar';
import { useEliminarApunte } from '@/features/materials/hooks/useApuntes';
import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import EditApunteModal from '@/features/materials/components/EditApunteModal';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import { useCompartir } from '@/shared/post/share/useCompartir';
import { compartirApunte } from '@/features/materials/utils/compartir';

const MENSAJE_ELIMINAR =
  'Esta acción no se puede deshacer. Se eliminarán también sus archivos, comentarios y votos.';

/**
 * Menú ⋯ de un material con todo lo que dispara: guardar, editar, eliminar y
 * reportar (los diálogos solo existen mientras están abiertos).
 * onEliminado: se llama tras eliminar (el detalle lo usa para cerrarse).
 * conCompartir: agrega "Compartir" al inicio (la tarjeta; el detalle ya tiene
 * su propio botón).
 */
export default function ApunteMenu({
  apunte,
  className,
  triggerClassName,
  onEliminado,
  conCompartir = false,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  // contenido ajeno: se elimina por moderación y pide el motivo
  const esAutor = puedeEditar(usuario, apunte.autor?.id);
  const guardarMut = useGuardar('apunte');
  const eliminarMut = useEliminarApunte();

  const [editando, setEditando] = useState(false);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState(null);
  const [reportando, setReportando] = useState(false);

  const { compartir, modal: modalCompartir } = useCompartir(
    compartirApunte(apunte),
  );

  const itemsBase = usePostMenuItems({
    autorId: apunte.autor?.id,
    guardado: apunte.esta_guardado,
    onGuardar: () =>
      guardarMut.mutate({ id: apunte.id, guardar: !apunte.esta_guardado }),
    onEditar: () => setEditando(true),
    onEliminar: () => setConfirmandoEliminar(true),
    onReportar: () => setReportando(true),
    iconSize: 14,
  });

  const items = conCompartir
    ? [
      {
        key: 'compartir',
        label: 'Compartir',
        icon: (
          <i
            className='ti ti-share-3'
            style={{ fontSize: 14 }}
          />
        ),
        onClick: compartir,
      },
      ...itemsBase,
    ]
    : itemsBase;

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  async function handleEliminar(moderacion = null) {
    setErrorEliminar(null);
    try {
      await eliminarMut.mutateAsync({ id: apunte.id, moderacion });
      setConfirmandoEliminar(false);
      onEliminado?.();
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, 'No se pudo eliminar el material.'));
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
        label='Más acciones del material'
        triggerClassName={triggerClassName}
      />
      {conCompartir && modalCompartir}
      {editando && (
        <EditApunteModal
          open
          onClose={() => setEditando(false)}
          apunte={apunte}
          // el docente no tiene carrera: elige entre los ramos de la del material
          carreraId={usuario?.carrera_id ?? apunte.ramo?.carrera_ids?.[0]}
        />
      )}

      {confirmandoEliminar && !esAutor && (
        <EliminarModeracionModal
          nombre='material'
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
          title='Eliminar material'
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
          tipoContenido='apunte'
          contenidoId={apunte.id}
          onReportado={onEliminado}
        />
      )}
    </div>
  );
}
