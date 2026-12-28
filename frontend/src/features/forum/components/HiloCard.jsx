import { Link, useNavigate, useLocation } from 'react-router-dom';
import { colorPorRamo } from '@/shared/lib/courseColors';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import { useVotar } from '@/shared/post/votes/useVotar';
import ChipsAutor from '@/shared/post/ChipsAutor';
import VotePill from '@/shared/post/votes/VotePill';
import BotonCompartir from '@/shared/post/share/BotonCompartir';
import { compartirHilo } from '@/features/forum/utils/compartir';
import HiloMenu from '@/features/forum/components/HiloMenu';
import MiniaturaHilo from '@/features/forum/components/MiniaturaHilo';
import { extractoPlano } from '@/shared/markdown/extractoPlano';
import { useRutaHashtag } from '@/shared/hooks/useRutaHashtag';
import QuitarGuardadoButton from '@/shared/post/bookmarks/QuitarGuardadoButton';
import ChipFiltrable from '@/shared/components/ChipFiltrable';
import ChipCuarentena from '@/shared/moderation/ChipCuarentena';
import { useForumFiltrosStore } from '@/features/forum/store/forumFiltrosStore';

// Tarjeta horizontal: miniatura a la izquierda (si hay imágenes) y el
// contenido a la derecha; acento del color del ramo en el borde izquierdo.
// `filtrable` (solo en el feed): el chip del ramo y el de "Resuelto" filtran
// el feed; un segundo clic sobre el filtro activo lo quita.
export default function HiloCard({
  hilo,
  enGuardados = false,
  filtrable = false,
}) {
  const ramoFiltro = useForumFiltrosStore((s) => s.filtros.ramo_id);
  const estadoFiltro = useForumFiltrosStore((s) => s.filtros.estado);
  const setFiltro = useForumFiltrosStore((s) => s.setFiltro);
  const navigate = useNavigate();
  const location = useLocation();
  const rutaHashtag = useRutaHashtag();
  const votarMut = useVotar('hilo');

  const ramoColor = colorPorRamo(hilo.ramo?.id);
  const extracto = extractoPlano(hilo.contenido ?? '', hilo.contenido_truncado);

  // El detalle (F2) se abre como modal sobre la lista, igual que en materiales.
  function abrirDetalle() {
    navigate(`/foro-por-ramos/${hilo.id}`, {
      state: { backgroundLocation: location },
    });
  }

  function handleVotar(e, tipo) {
    e.stopPropagation();
    votarMut.mutate({ id: hilo.id, tipo });
  }

  function alternarFiltro(clave, valor, actual) {
    setFiltro(clave, actual === valor ? null : valor);
  }

  return (
    <div
      data-publicacion
      onClick={abrirDetalle}
      className='relative mb-2 flex cursor-pointer overflow-hidden rounded-[14px] border border-white/[0.06] bg-[#1E1E24] transition-colors hover:border-white/[0.12]'
    >
      {/* acento del ramo */}
      <span
        aria-hidden='true'
        className='absolute inset-y-0 left-0 w-[3px]'
        style={{ background: ramoColor }}
      />

      {enGuardados ? (
        <QuitarGuardadoButton
          tipo='hilo'
          id={hilo.id}
          className='absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/[0.08]'
        />
      ) : (
        <HiloMenu
          hilo={hilo}
          className='absolute right-2 top-2 z-10'
          triggerClassName='flex h-7 w-7 items-center justify-center rounded-full text-base text-neutral-500 transition-colors hover:bg-white/[0.08] hover:text-neutral-200'
        />
      )}

      <div className='flex min-w-0 flex-1 gap-3 py-3 pl-4 pr-3 sm:gap-4'>
        <MiniaturaHilo archivos={hilo.archivos} />

        <div className='min-w-0 flex-1'>
          <div className='mb-1.5 flex flex-wrap items-center gap-1.5 pr-8'>
            <ChipFiltrable
              onFiltrar={
                filtrable && hilo.ramo
                  ? () => alternarFiltro('ramo_id', hilo.ramo.id, ramoFiltro)
                  : undefined
              }
              activo={!!hilo.ramo && ramoFiltro === hilo.ramo.id}
              titulo={`Ver solo hilos de ${hilo.ramo?.nombre}`}
              className='max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide'
              style={{ background: `${ramoColor}22`, color: ramoColor }}
            >
              {hilo.ramo?.nombre}
            </ChipFiltrable>
            {hilo.en_cuarentena && <ChipCuarentena />}
            {hilo.resuelto && (
              <ChipFiltrable
                onFiltrar={
                  filtrable
                    ? () => alternarFiltro('estado', 'resueltos', estadoFiltro)
                    : undefined
                }
                activo={estadoFiltro === 'resueltos'}
                titulo='Ver solo hilos resueltos'
                className='flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400'
              >
                <i className='ti ti-circle-check text-[11px]' /> Resuelto
              </ChipFiltrable>
            )}
          </div>

          <h3 className='line-clamp-2 break-words text-[15px] font-bold leading-snug text-neutral-50'>
            {hilo.titulo}
          </h3>

          <div className='mt-0.5 flex flex-wrap items-center gap-x-1 text-[11.5px] text-neutral-500'>
            <Link
              to={`/perfil/usuario/${hilo.autor?.nombre_usuario}`}
              onClick={(e) => e.stopPropagation()}
              className='font-semibold text-neutral-400 transition hover:text-neutral-100 hover:underline'
            >
              u/{hilo.autor?.nombre_usuario}
            </Link>
            <ChipsAutor autor={hilo.autor} />
            <span>· {formatearTiempoRelativo(hilo.creado_en)}</span>
            {hilo.editado_en && (
              <span className='text-neutral-600'>
                · editado {formatearTiempoRelativo(hilo.editado_en)}
              </span>
            )}
          </div>

          {extracto && (
            <p className='mt-1 line-clamp-2 break-words text-[12.5px] leading-relaxed text-neutral-400'>
              {extracto}
            </p>
          )}

          {hilo.hashtags?.length > 0 && (
            // una sola línea; lo que no cabe se recorta
            <div className='mt-1.5 truncate text-[11px]'>
              {hilo.hashtags.map((tag) => (
                <Link
                  key={tag}
                  to={rutaHashtag(tag, 'foro', hilo.ramo?.carreras)}
                  onClick={(e) => e.stopPropagation()}
                  className='mr-1.5 text-blue-400 hover:underline'
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          <div className='mt-2.5 flex flex-wrap items-center gap-2 text-[11.5px] text-neutral-500'>
            <VotePill
              miVoto={hilo.mi_voto}
              votosNeto={hilo.votos_neto}
              onVotar={handleVotar}
              colores='foro'
            />

            <button
              type='button'
              onClick={(e) => {
                e.stopPropagation();
                abrirDetalle();
              }}
              className='flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 transition-colors hover:bg-white/[0.1] hover:text-neutral-200'
            >
              <i className='ti ti-message-circle-2 text-[13px]' />{' '}
              {hilo.comentarios_count}
            </button>

            <BotonCompartir {...compartirHilo(hilo)} />
          </div>
        </div>
      </div>
    </div>
  );
}