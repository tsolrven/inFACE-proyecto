import PostActionsMenu from '@/shared/post/actions/PostActionsMenu';
import usePostMenuItems from '@/shared/post/actions/usePostMenuItems';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEscribir } from '@/shared/auth/roles';
import { useRestriccion } from '@/shared/moderation/useRestriccion';

// Color del ícono de voto (activo y hover). En los comentarios es solo el
// ícono sobre fondo oscuro: el ciruela usa su tono claro para que se vea.
// La paleta llega en `acciones.coloresVoto` (CommentsSection).
const COLORES_VOTO = {
  predeterminado: {
    up: 'text-[#FF6B35]',
    hoverUp: 'enabled:hover:text-[#FF6B35]',
    down: 'text-[#7B8CDE]',
    hoverDown: 'enabled:hover:text-[#7B8CDE]',
  },
  foro: {
    up: 'text-[#10B981]',
    hoverUp: 'enabled:hover:text-[#10B981]',
    down: 'text-[#C66C91]',
    hoverDown: 'enabled:hover:text-[#C66C91]',
  },
  materiales: {
    up: 'text-[#24A6C5]',
    hoverUp: 'enabled:hover:text-[#24A6C5]',
    down: 'text-[#C66C91]',
    hoverDown: 'enabled:hover:text-[#C66C91]',
  },
  anuncios: {
    up: 'text-[#D99A24]',
    hoverUp: 'enabled:hover:text-[#D99A24]',
    down: 'text-[#C66C91]',
    hoverDown: 'enabled:hover:text-[#C66C91]',
  },
};

export default function CommentActions({
  comentario,
  acciones,
  puedeResponder,
  onResponder,
  onEditar,
  onEliminar,
  onReportar,
}) {
  const usuario = useAuthStore((s) => s.usuario);
  const puedeVotar = puedeEscribir(usuario);
  const { propsBloqueo } = useRestriccion();
  const colores =
    COLORES_VOTO[acciones.coloresVoto] ?? COLORES_VOTO.predeterminado;
  const items = usePostMenuItems({
    autorId: comentario.autor?.id,
    guardado: comentario.esta_guardado,
    onGuardar: () =>
      acciones.guardar.mutate({
        id: comentario.id,
        guardar: !comentario.esta_guardado,
      }),
    onEditar,
    onEliminar,
    onReportar,
  });

  function votar(tipo) {
    acciones.votar.mutate({ id: comentario.id, tipo });
  }

  return (
    <div className='flex items-center gap-3'>
      <div className='flex items-center gap-1'>
        <button
          type='button'
          disabled={!puedeVotar}
          onClick={() => votar('up')}
          aria-label='Votar a favor'
          aria-pressed={comentario.mi_voto === 'up'}
          className={`flex items-center transition-colors ${colores.hoverUp} disabled:cursor-not-allowed disabled:opacity-50 ${comentario.mi_voto === 'up' ? colores.up : 'text-neutral-600'
            }`}
        >
          <i className='ti ti-arrow-big-up text-[13px]' />
        </button>
        <span className='min-w-[14px] text-center text-[11.5px] font-semibold text-neutral-400'>
          {comentario.votos_neto}
        </span>
        <button
          type='button'
          disabled={!puedeVotar}
          onClick={() => votar('down')}
          aria-label='Votar en contra'
          aria-pressed={comentario.mi_voto === 'down'}
          className={`flex items-center transition-colors ${colores.hoverDown} disabled:cursor-not-allowed disabled:opacity-50 ${
            comentario.mi_voto === 'down' ? colores.down : 'text-neutral-600'
          }`}
        >
          <i className='ti ti-arrow-big-down text-[13px]' />
        </button>
      </div>

      {puedeResponder && puedeEscribir(usuario) && (
        <button
          type='button'
          onClick={onResponder}
          {...propsBloqueo}
          className='flex items-center gap-1 text-[11.5px] text-neutral-600 transition-colors hover:text-neutral-200'
        >
          <i className='ti ti-message-reply' /> Responder
        </button>
      )}

      {acciones.extra?.(comentario)}

      <PostActionsMenu
        items={items}
        label='Más acciones del comentario'
      />
    </div>
  );
}
