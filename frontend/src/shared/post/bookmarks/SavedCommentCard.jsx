import { Link, useNavigate, useLocation } from 'react-router-dom';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import ChipsAutor from '@/shared/post/ChipsAutor';
import QuitarGuardadoButton from '@/shared/post/bookmarks/QuitarGuardadoButton';

// Dónde está el comentario. `oculto`: quien mira reportó esa publicación o
// está en cuarentena; null: ya no existe.
function textoPadre(padre) {
  if (padre?.oculto === 'reportado') return 'una publicación que reportaste';
  if (padre?.oculto === 'cuarentena') return 'una publicación en revisión';
  return padre?.titulo ?? 'una publicación eliminada';
}

// `rutaDe(padre)` la define cada módulo: recibe la publicación a la que pertenece
// el comentario ({ id, tipo_contenido, titulo }) y devuelve su ruta, o null.
export default function SavedCommentCard({ comentario, rutaDe }) {
  const navigate = useNavigate();
  const location = useLocation();

  const padre = comentario.contenido_padre;
  // sin enlace si la publicación está oculta para quien mira
  const ruta = padre && !padre.oculto ? (rutaDe?.(padre) ?? null) : null;

  function irAlPost() {
    if (!ruta) return;
    navigate(`${ruta}?comentario=${comentario.id}`, {
      state: { backgroundLocation: location },
    });
  }

  return (
    <div
      onClick={irAlPost}
      className={`mb-2 flex flex-col gap-1.5 rounded-[14px] border border-white/[0.06] bg-[#1E1E24] p-3 transition-colors hover:border-white/[0.12] ${
        ruta ? 'cursor-pointer' : 'cursor-default opacity-70'
      }`}
    >
      <div className='flex items-center justify-between gap-2'>
        <span className='truncate text-[11.5px] text-neutral-600'>
          en{' '}
          <b className='text-neutral-400'>
            {textoPadre(padre)}
          </b>
        </span>
        <QuitarGuardadoButton
          tipo='comentario'
          id={comentario.id}
        />
      </div>

      <div className='flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-neutral-600'>
        {comentario.autor?.nombre_usuario ? (
          <Link
            to={`/perfil/usuario/${comentario.autor.nombre_usuario}`}
            onClick={(e) => e.stopPropagation()}
            className='font-semibold text-neutral-400 transition hover:text-neutral-100 hover:underline'
          >
            u/{comentario.autor.nombre_usuario}
          </Link>
        ) : (
          <span className='font-semibold text-neutral-400'>[eliminado]</span>
        )}
        <ChipsAutor autor={comentario.autor} />
        <span>· {formatearTiempoRelativo(comentario.creado_en)}</span>
      </div>

      <p className='whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-100'>
        {comentario.eliminado ? (
          <span className='italic text-neutral-600'>
            {comentario.eliminado_por === 'moderacion'
              ? 'Comentario eliminado por moderación'
              : 'Comentario eliminado por el usuario'}
          </span>
        ) : (
          <>
            {comentario.contenido}
            {comentario.imagen && (
              <span className='mt-1 flex items-center gap-1 text-[12px] text-neutral-500'>
                <i className='ti ti-photo' /> Imagen adjunta
              </span>
            )}
          </>
        )}
      </p>
    </div>
  );
}
