import { useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import AvisoCuarentena from '@/shared/moderation/AvisoCuarentena';
import Modal, { ModalHeader } from '@/shared/components/ui/Modal';
import CommentsSection from '@/shared/post/comments/CommentsSection';
import ErrorDetalle from '@/shared/post/ErrorDetalle';
import { colorPorRamo } from '@/shared/lib/courseColors';
import {
  metaDeArchivo,
  metaDeBadge,
  metaDeLink,
  estiloDeLink,
  badgesDeApunte,
} from '@/features/materials/utils/fileMeta';
import { categoriaVisible } from '@/features/materials/utils/categorias';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import ChipsAutor from '@/shared/post/ChipsAutor';
import { useApunte } from '@/features/materials/hooks/useApuntes';
import { useVotar } from '@/shared/post/votes/useVotar';
import ApunteMenu from '@/features/materials/components/ApunteMenu';
import BotonEstrella from '@/shared/post/votes/BotonEstrella';
import BotonCompartir from '@/shared/post/share/BotonCompartir';
import { compartirApunte } from '@/features/materials/utils/compartir';
import { CodeViewer } from '@/features/materials/components/CodigoDiferido';
import TarjetaArchivo from '@/shared/archivos/TarjetaArchivo';
import { useCerrarDetalle } from '@/shared/hooks/useCerrarDetalle';
import { useRutaHashtag } from '@/shared/hooks/useRutaHashtag';
import MarkdownView from '@/shared/markdown/MarkdownView';

export default function MaterialDetailModal() {
  const { id } = useParams();
  const rutaHashtag = useRutaHashtag();

  const {
    data: apunte,
    isPending: cargando,
    isFetching,
    error,
    refetch,
  } = useApunte(id);
  const votarMut = useVotar('apunte');
  const comentariosRef = useRef(null);
  const categoria = categoriaVisible(apunte?.categoria);

  const handleClose = useCerrarDetalle(
    'materiales',
    apunte?.ramo?.carreras,
  );

  function handleVotar(e) {
    e.stopPropagation();
    votarMut.mutate({ id: apunte.id, tipo: 'up' });
  }

  return (
    <Modal
      open
      onClose={handleClose}
      maxWidth='740px'
    >
      {cargando && (
        <div className='flex items-center justify-center py-20'>
          <i className='ti ti-loader-2 animate-spin text-2xl text-neutral-600' />
        </div>
      )}

      {error && !cargando && (
        <ErrorDetalle
          error={error}
          reintentando={isFetching}
          onReintentar={() => refetch()}
          onCerrar={handleClose}
        />
      )}

      {apunte && !cargando && (
        <>
          <ModalHeader
            onClose={handleClose}
            rightContent={
              <ApunteMenu
                apunte={apunte}
                triggerClassName='flex h-[30px] w-[30px] items-center justify-center rounded-lg text-base text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-neutral-100'
                onEliminado={handleClose}
              />
            }
          >
            <button
              type='button'
              onClick={handleClose}
              title='Volver'
              className='flex h-[30px] w-[30px] items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-neutral-100'
            >
              <i className='ti ti-arrow-left text-base' />
            </button>
            <span
              className='rounded-full px-2 py-0.5 text-[10px] font-bold'
              style={{
                background: `${colorPorRamo(apunte.ramo?.id)}22`,
                color: colorPorRamo(apunte.ramo?.id),
              }}
            >
              {apunte.ramo?.nombre}
            </span>
            {categoria && (
              <span className='flex items-center gap-1 whitespace-nowrap rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-neutral-300'>
                <i className={`ti ${categoria.icon} text-[11px]`} />
                {categoria.label}
              </span>
            )}
          </ModalHeader>

          <div className='px-6 pb-4 pt-5'>
            {apunte.en_cuarentena && <AvisoCuarentena />}
            <h2 className='mb-3 text-[18px] font-bold leading-snug text-neutral-100'>
              {apunte.titulo}
            </h2>

            <BadgesPrincipales etiquetas={badgesDeApunte(apunte)} />

            <div className='mb-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px] text-neutral-600'>
              <Link
                to={`/perfil/usuario/${apunte.autor?.nombre_usuario}`}
                className='flex items-center gap-2 transition hover:opacity-80'
              >
                <div className='flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full bg-pink-500/10 text-[9px] font-bold text-pink-500'>
                  {apunte.autor?.nombre_usuario?.slice(0, 2).toUpperCase()}
                </div>
                <span>
                  por{' '}
                  <b className='text-neutral-400 hover:text-neutral-100 hover:underline'>
                    u/{apunte.autor?.nombre_usuario}
                  </b>
                </span>
              </Link>
              <ChipsAutor autor={apunte.autor} />
              <span>·</span>
              <span>{formatearTiempoRelativo(apunte.creado_en)}</span>
              {apunte.editado_en && (
                <span className='text-neutral-700'>
                  · editado {formatearTiempoRelativo(apunte.editado_en)}
                </span>
              )}
            </div>

            {apunte.descripcion && (
              <div className='mb-4'>
                <MarkdownView contenido={apunte.descripcion} />
              </div>
            )}

            {apunte.fuente && (
              <p className='mb-4 break-words text-[12.5px] text-neutral-400'>
                <i className='ti ti-quote mr-1 text-[13px] text-neutral-500' />
                <span className='font-semibold'>Fuente:</span> {apunte.fuente}
              </p>
            )}

            <DetalleArchivos apunte={apunte} />

            {apunte.hashtags?.length > 0 && (
              <div className='mb-4 flex flex-wrap gap-1.5'>
                {apunte.hashtags.map((tag) => (
                  <Link
                    key={tag}
                    to={rutaHashtag(tag, 'materiales', apunte.ramo?.carreras)}
                    className='text-[11.5px] text-blue-400 hover:underline'
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}

            <div className='flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11.5px] text-neutral-500'>
              <BotonEstrella
                miVoto={apunte.mi_voto}
                total={apunte.votos_neto}
                onVotar={handleVotar}
              />

              <button
                type='button'
                onClick={() =>
                  comentariosRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className='flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 transition-colors hover:bg-white/[0.1] hover:text-neutral-200'
              >
                <i className='ti ti-message-circle-2 text-[13px]' />{' '}
                {apunte.comentarios_count ?? 0}
              </button>

              <BotonCompartir {...compartirApunte(apunte)} />

              {/* suma las de cada archivo: sin archivos no aplica */}
              {apunte.archivos?.length > 0 && (
                <span className='ml-auto flex items-center gap-1'>
                  <i className='ti ti-download text-[13px]' />{' '}
                  {apunte.descargas ?? 0}{' '}
                  {apunte.descargas === 1
                    ? 'descarga de archivos'
                    : 'descargas de archivos'}
                </span>
              )}
            </div>
          </div>

          <div
            ref={comentariosRef}
            className='border-t border-white/[0.06] bg-[rgba(23,23,27,0.4)] p-6'
          >
            <CommentsSection
              tipoContenido='apunte'
              contenidoId={id}
              total={apunte.comentarios_count ?? 0}
              placeholder='Escribe un comentario o duda sobre este material...'
              coloresVoto='materiales'
            />
          </div>
        </>
      )}
    </Modal>
  );
}

function BadgesPrincipales({ etiquetas }) {
  if (!etiquetas?.length) return null;

  return (
    <div className='mb-3 flex flex-wrap gap-1.5'>
      {etiquetas.map((valor) => {
        const meta = metaDeBadge(valor);
        if (!meta) return null;
        return (
          <span
            key={valor}
            className='flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold'
            style={{ background: meta.bg, color: meta.color }}
          >
            <i className={`ti ${meta.icon} text-[13px]`} />
            {meta.label}
          </span>
        );
      })}
    </div>
  );
}

function DetalleArchivos({ apunte }) {
  const tieneLinks = apunte.links?.length > 0;
  const tieneSnippet = !!apunte.codigo_snippet;
  const tieneArchivos = apunte.archivos?.length > 0;

  if (!tieneLinks && !tieneSnippet && !tieneArchivos) return null;

  return (
    <div className='mb-4 flex flex-col gap-3'>
      {tieneLinks &&
        apunte.links.map((link, i) => {
          const meta = metaDeLink(link);
          const estilo = estiloDeLink(link);
          return (
            <a
              key={i}
              href={link}
              target='_blank'
              rel='noreferrer'
              className='flex items-center gap-2 rounded-md border px-3 py-2 text-[12.5px] font-medium hover:underline'
              style={{
                borderColor: estilo.border,
                background: estilo.bg,
                color: estilo.color,
              }}
            >
              <i
                className={`ti ${meta.icon} text-base`}
                style={{ color: meta.color }}
              />{' '}
              {link}
            </a>
          );
        })}

      {tieneSnippet && (
        <CodeViewer
          codigo={apunte.codigo_snippet}
          lenguaje={apunte.lenguaje_snippet}
          maxHeight='420px'
        />
      )}

      {/* tarjetas tipo Gmail: miniatura del PDF o de la imagen; los demás
          tipos, su ícono con el color de su chip */}
      {tieneArchivos && (
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
          {apunte.archivos.map((archivo) => (
            <TarjetaArchivo
              key={archivo.id}
              archivo={archivo}
              meta={metaDeArchivo(archivo)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
