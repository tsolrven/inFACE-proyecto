import { useState } from 'react';
import { mensajeDeError } from '@/shared/lib/errores';
import { useAuthStore } from '@/shared/auth/authStore';
import { useGuardar } from '@/shared/post/bookmarks/useGuardar';
import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import EditarAnuncioModal from '@/features/announcements/components/EditarAnuncioModal';
import DestacarAnuncioModal from '@/features/announcements/components/DestacarAnuncioModal';
import { useEliminarAnuncio } from '@/features/announcements/hooks/useAnuncios';
import {
  puedeEditarAnuncio,
  puedeEliminarAnuncio,
  puedeFijarAnuncio,
} from '@/features/announcements/utils/permisos';
import { useFijarAnuncio } from '@/features/announcements/hooks/useAnuncios';
import { mostrarToast } from '@/shared/stores/toastStore';
import {
  useRestriccion,
  MENSAJE_RESTRICCION,
} from '@/shared/moderation/useRestriccion';

const MENSAJE_ELIMINAR =
  'Esta acción no se puede deshacer. Se eliminarán también sus archivos, comentarios, votos y guardados.';

/**
 * Menú ⋯ de un anuncio: guardar, editar, eliminar y reportar.
 * "Editar" lo decide puedeEditarAnuncio (solo el autor que conserva el permiso
 * de publicar). "Eliminar" lo decide puedeEliminarAnuncio (el autor siempre,
 * aunque ya no tenga el cargo, y el superadmin).
 */

export default function AnuncioMenu({
  anuncio,
  className,
  triggerClassName,
  onEliminado,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  // contenido ajeno: se elimina por moderación y pide el motivo
  const esAutor = usuario?.id === anuncio.autor?.id;
  const guardarMut = useGuardar('anuncio');
  const eliminarMut = useEliminarAnuncio();
  const fijarMut = useFijarAnuncio();
  const fijado = !!anuncio.fijado_en;
  const { restringida } = useRestriccion();
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState(null);
  const [reportando, setReportando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [destacando, setDestacando] = useState(false);
  const puedeEliminar = puedeEliminarAnuncio(usuario, anuncio);
  const puedeEditar = puedeEditarAnuncio(usuario, anuncio);

  const itemsBase = usePostMenuItems({
    autorId: anuncio.autor?.id,
    guardado: anuncio.esta_guardado,
    onGuardar: () =>
      guardarMut.mutate({ id: anuncio.id, guardar: !anuncio.esta_guardado }),
    onEditar: () => setEditando(true),
    onEliminar: () => setConfirmandoEliminar(true),
    onReportar: () => setReportando(true),
    permitirEditar: puedeEditar,
    permitirEliminar: puedeEliminar,
    iconSize: 14,
  });
  const puedeFijar = puedeFijarAnuncio(usuario, anuncio);
  // igual que el backend (exigirSinRestriccion en /fijar)
  const bloqueoFijar = restringida ? MENSAJE_RESTRICCION : null;

  const items = [
    {
      key: 'fijar',
      label: fijado ? 'Cambiar fecha del destacado' : 'Fijar como destacado',
      icon: (
        <i
          className={`ti ${fijado ? 'ti-calendar' : 'ti-pin'}`}
          style={{ fontSize: 14 }}
        />
      ),
      onClick: () => setDestacando(true),
      hidden: !puedeFijar,
      bloqueo: bloqueoFijar,
    },
    {
      key: 'desfijar',
      label: 'Quitar de destacado',
      icon: (
        <i
          className='ti ti-pinned-off'
          style={{ fontSize: 14 }}
        />
      ),
      onClick: () =>
        fijarMut.mutate(
          { id: anuncio.id, fijado: false },
          {
            onSuccess: () => mostrarToast('Anuncio quitado de destacado'),
            onError: (err) =>
              mostrarToast(err.message || 'No se pudo cambiar el destacado'),
          },
        ),
      hidden: !puedeFijar || !fijado,
      bloqueo: bloqueoFijar,
    },
    ...itemsBase,
  ];

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  async function handleEliminar(moderacion = null) {
    setErrorEliminar(null);
    try {
      await eliminarMut.mutateAsync({ id: anuncio.id, moderacion });
      setConfirmandoEliminar(false);
      onEliminado?.();
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, 'No se pudo eliminar el anuncio.'));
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
        label='Más acciones del anuncio'
        triggerClassName={triggerClassName}
      />

      {confirmandoEliminar && !esAutor && (
        <EliminarModeracionModal
          nombre='anuncio'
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
          title='Eliminar anuncio'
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
          tipoContenido='anuncio'
          contenidoId={anuncio.id}
          onReportado={onEliminado}
        />
      )}

      {destacando && (
        <DestacarAnuncioModal
          anuncio={anuncio}
          onClose={() => setDestacando(false)}
        />
      )}

      {editando && (
        <EditarAnuncioModal
          anuncioId={anuncio.id}
          onClose={() => setEditando(false)}
          onGuardado={() => setEditando(false)}
        />
      )}
    </div>
  );
}
