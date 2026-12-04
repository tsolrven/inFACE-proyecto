import { useAuthStore } from '@/shared/auth/authStore';
import { esStaff, puedeEditar, puedeEliminar } from '@/shared/auth/roles';
import BookmarkIcon from '@/shared/post/bookmarks/BookmarkIcon';
import {
  useRestriccion,
  MENSAJE_RESTRICCION,
} from '@/shared/moderation/useRestriccion';

// Acciones del menú ⋯ de cualquier contenido (material, comentario, hilo...).
// No ejecuta nada: cada llamador decide qué hace cada acción.
export default function usePostMenuItems({
  autorId,
  guardado,
  onGuardar,
  onEditar,
  onEliminar,
  onReportar,
  permitirEditar,
  permitirEliminar,
  iconSize = 13,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  const esAutor = puedeEditar(usuario, autorId);
  // el llamador puede imponer su propia regla (ej: anuncios)
  const puedeBorrar = permitirEliminar ?? puedeEliminar(usuario, autorId);
  const puedeModificar = permitirEditar ?? esAutor;
  // un moderador elimina directamente: no necesita reportar contenido ajeno
  const esModerador = esStaff(usuario?.rol);
  const estiloIcono = { fontSize: iconSize };
  // con restricción, Editar se ve pero no se puede usar (PostActionsMenu)
  const { restringida } = useRestriccion();

  return [
    {
      key: 'guardar',
      label: guardado ? 'Quitar de guardados' : 'Guardar',
      icon: (
        <BookmarkIcon
          filled={guardado}
          className={guardado ? 'text-white' : ''}
          style={estiloIcono}
        />
      ),
      onClick: onGuardar,
    },
    {
      key: 'editar',
      label: 'Editar',
      icon: (
        <i
          className='ti ti-edit'
          style={estiloIcono}
        />
      ),
      onClick: onEditar,
      hidden: !puedeModificar,
      bloqueo: restringida ? MENSAJE_RESTRICCION : null,
    },
    {
      key: 'eliminar',
      label: esAutor ? 'Eliminar' : 'Eliminar (moderación)',
      icon: (
        <i
          className='ti ti-trash'
          style={estiloIcono}
        />
      ),
      onClick: onEliminar,
      danger: true,
      hidden: !puedeBorrar,
    },
    {
      key: 'reportar',
      label: 'Reportar',
      icon: (
        <i
          className='ti ti-flag'
          style={estiloIcono}
        />
      ),
      onClick: onReportar,
      danger: true,
      hidden: esAutor || esModerador,
    },
  ];
}
