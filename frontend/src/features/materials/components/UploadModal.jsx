import { lazy, Suspense, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCrearApunte } from '@/features/materials/hooks/useApuntes';
import Modal, { ModalHeader } from '@/shared/components/ui/Modal';
import Button from '@/shared/components/ui/Button';
import { useRestriccion } from '@/shared/moderation/useRestriccion';
import SelectorRamo from '@/shared/components/SelectorRamo';
import { CodeEditor } from '@/features/materials/components/CodigoDiferido';
import InfoTooltip from '@/shared/components/ui/InfoTooltip';
import { normalizarHashtags, validarHashtags } from '@/shared/lib/hashtags';
import Campo from '@/shared/components/form/Campo';
import { inputClasses } from '@/shared/components/form/inputClasses';
import HashtagsInput from '@/shared/components/form/HashtagsInput';
import ArchivosInput from '@/shared/components/form/ArchivosInput';
import { useArchivosForm } from '@/shared/hooks/useArchivosForm';
import { iconoDeAdjunto } from '@/features/materials/utils/fileMeta';
import CharCounter from '@/shared/components/ui/CharCounter';
import {
  TITULO_MIN,
  TITULO_MAX,
  DESCRIPCION_MAX,
  SNIPPET_MAX,
  LINKS_MAX,
  LINK_MAX,
  MAX_ARCHIVOS,
  MAX_TAMANIO_MB,
  MAX_TAMANIO_BYTES,
  ADJUNTOS_EXTENSIONES,
} from '@/features/materials/utils/limites';
import CampoFuente from '@/features/materials/components/CampoFuente';
import SelectorCategoria from '@/features/materials/components/SelectorCategoria';
import { normalizarLinks } from '@/features/materials/utils/normalizarLinks';
import { mensajeDeError } from '@/shared/lib/errores';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import { MODULOS } from '@/shared/config/modulos';

// Tiptap + ProseMirror solo se descargan al abrir el formulario
const MarkdownEditor = lazy(() => import('@/shared/editor/MarkdownEditor'));

const TIPOS = [
  { value: 'file', icon: 'ti-upload', label: 'Archivo' },
  { value: 'link', icon: 'ti-link', label: 'Link' },
  { value: 'snippet', icon: 'ti-code', label: 'Snippet de código' },
];

const FUENTES_INICIALES = { file: false, link: false, snippet: false };

export default function UploadModal({ open, onClose, carreraId }) {
  const [fuentes, setFuentes] = useState(FUENTES_INICIALES);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [ramoId, setRamoId] = useState('');
  // sin una por defecto: que nadie deje «Otro» por descuido
  const [categoria, setCategoria] = useState('');
  const [fuenteOriginal, setFuenteOriginal] = useState('');
  const [hashtagsTexto, setHashtagsTexto] = useState('');
  const [links, setLinks] = useState(['']);
  const [codigoSnippet, setCodigoSnippet] = useState('');
  const [lenguajeSnippet, setLenguajeSnippet] = useState('texto');
  const [error, setError] = useState(null);
  const [confirmandoSalir, setConfirmandoSalir] = useState(false);
  const { propsBloqueo } = useRestriccion();
  const crear = useCrearApunte();
  const enviando = crear.isPending;
  const navigate = useNavigate();
  const location = useLocation();
  const adjuntos = useArchivosForm({
    max: MAX_ARCHIVOS,
    maxBytes: MAX_TAMANIO_BYTES,
    extensiones: ADJUNTOS_EXTENSIONES,
    singular: 'archivo',
    plural: 'archivos',
  });

  const hashtags = normalizarHashtags(hashtagsTexto);
  const errorHashtags = validarHashtags(hashtags);

  function toggleFuente(value) {
    setFuentes((prev) => ({ ...prev, [value]: !prev[value] }));
  }

  function actualizarLink(index, valor) {
    setLinks((prev) => prev.map((l, i) => (i === index ? valor : l)));
  }

  function agregarLink() {
    setLinks((prev) => (prev.length >= LINKS_MAX ? prev : [...prev, '']));
  }

  function quitarLink(index) {
    setLinks((prev) =>
      prev.length === 1 ? [''] : prev.filter((_, i) => i !== index),
    );
  }

  function resetForm() {
    setFuentes(FUENTES_INICIALES);
    setTitulo('');
    setDescripcion('');
    setRamoId('');
    setCategoria('');
    setFuenteOriginal('');
    setHashtagsTexto('');
    setLinks(['']);
    setCodigoSnippet('');
    setLenguajeSnippet('texto');
    adjuntos.reiniciar();
    setError(null);
  }

  function handleClose() {
    if (enviando) return;
    resetForm();
    onClose();
  }

  // cambiar el tipo, el ramo o la categoría no se considera trabajo perdido
  const hayCambios =
    titulo.trim() !== '' ||
    descripcion.trim() !== '' ||
    fuenteOriginal.trim() !== '' ||
    hashtagsTexto.trim() !== '' ||
    links.some((l) => l.trim() !== '') ||
    codigoSnippet.trim() !== '' ||
    adjuntos.hayCambios;

  function intentarCerrar() {
    if (enviando) return;
    if (hayCambios) setConfirmandoSalir(true);
    else handleClose();
  }

  function descartar() {
    setConfirmandoSalir(false);
    handleClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!ramoId) {
      setError('Debes seleccionar un ramo.');
      return;
    }
    if (!categoria) {
      setError('Debes seleccionar una categoría.');
      return;
    }
    if (titulo.trim().length < TITULO_MIN) {
      setError(`El título debe tener al menos ${TITULO_MIN} caracteres.`);
      return;
    }
    if (descripcion.length > DESCRIPCION_MAX) {
      setError(
        `La descripción no puede superar ${DESCRIPCION_MAX} caracteres (tiene ${descripcion.length}).`,
      );
      return;
    }
    if (errorHashtags) {
      setError(errorHashtags);
      return;
    }
    if (!fuentes.file && !fuentes.link && !fuentes.snippet) {
      setError(
        'Selecciona al menos un tipo de contenido: archivo, link o snippet.',
      );
      return;
    }
    // cupo, tamaño y extensión ya se validan al elegir cada archivo
    if (fuentes.file && adjuntos.nuevos.length === 0) {
      setError('Selecciona al menos un archivo.');
      return;
    }
    if (fuentes.link && links.every((l) => !l.trim())) {
      setError('Ingresa al menos un link.');
      return;
    }
    if (fuentes.snippet && !codigoSnippet.trim()) {
      setError('Pega el código del snippet.');
      return;
    }
    if (fuentes.snippet && codigoSnippet.length > SNIPPET_MAX) {
      setError(`El snippet no puede superar ${SNIPPET_MAX} caracteres.`);
      return;
    }

    try {
      const creado = await crear.mutateAsync({
        payload: {
          titulo,
          descripcion,
          ramo_id: ramoId,
          categoria,
          fuente: fuenteOriginal,
          hashtags,
          links: fuentes.link ? normalizarLinks(links) : undefined,
          codigo_snippet: fuentes.snippet ? codigoSnippet : undefined,
          lenguaje_snippet: fuentes.snippet ? lenguajeSnippet : undefined,
        },
        archivos: fuentes.file ? adjuntos.nuevos : [],
      });
      resetForm();
      onClose();
      // publicado: se abre su detalle como modal sobre la lista (igual que el foro)
      navigate(`/repositorio-materiales/${creado.id}`, {
        state: { backgroundLocation: location },
      });
    } catch (err) {
      setError(
        mensajeDeError(err, 'Ocurrió un error al publicar el material.'),
      );
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={intentarCerrar}
        maxWidth='560px'
        className={MODULOS.materiales.color.tema}
      >
        <ModalHeader onClose={intentarCerrar}>
          <span className='text-[15px] font-semibold text-neutral-100'>
            Subir material
          </span>
        </ModalHeader>

        <form
          onSubmit={handleSubmit}
          className='flex flex-col gap-3.5 p-5'
        >
          {/* selector de tipo (múltiple: se puede combinar más de uno) */}
          <div className='flex gap-2'>
            {TIPOS.map((t) => (
              <button
                key={t.value}
                type='button'
                aria-pressed={fuentes[t.value]}
                onClick={() => toggleFuente(t.value)}
                className={`flex flex-1 flex-col items-center gap-1 rounded-[10px] border py-2.5 text-[11.5px] font-medium transition-colors ${
                  fuentes[t.value]
                    ? 'border-acento/40 bg-acento/10 text-acento'
                    : 'border-white/[0.07] text-neutral-500 hover:border-white/[0.18] hover:text-neutral-200'
                }`}
              >
                <i className={`ti ${t.icon} text-lg`} />
                {t.label}
              </button>
            ))}
          </div>
          <p className='-mt-2 text-[11px] text-neutral-600'>
            Puedes combinar más de uno (ej: archivo + link).
          </p>

          <Campo label='Ramo'>
            <SelectorRamo
              carreraId={carreraId}
              value={ramoId}
              onChange={setRamoId}
            />
          </Campo>

          <SelectorCategoria
            value={categoria}
            onChange={setCategoria}
          />

          <Campo
            label='Título'
            extra={
              <CharCounter
                value={titulo}
                max={TITULO_MAX}
              />
            }
          >
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder='Ej: Resumen completo Certamen 1...'
              maxLength={TITULO_MAX}
              className={inputClasses}
            />
          </Campo>

          <Campo label='Descripción (opcional)'>
            <Suspense
              fallback={
                <div className='flex h-[180px] items-center justify-center rounded-[10px] border border-white/[0.09] bg-[#17171B] text-neutral-600'>
                  <i className='ti ti-loader-2 animate-spin text-xl' />
                </div>
              }
            >
              <MarkdownEditor
                valorInicial={descripcion}
                onChange={setDescripcion}
                max={DESCRIPCION_MAX}
                barra='reducida'
                ariaLabel='Descripción del material'
                placeholder='Cuenta de qué se trata este material...'
              />
            </Suspense>
          </Campo>

          <CampoFuente
            value={fuenteOriginal}
            onChange={setFuenteOriginal}
          />

          <HashtagsInput
            value={hashtagsTexto}
            onChange={setHashtagsTexto}
            error={errorHashtags}
            placeholder='#certamen1 #derivadas #integrales'
          />

          {fuentes.file && (
            <ArchivosInput
              control={adjuntos}
              label={
                <span className='flex items-center gap-1.5'>
                  Archivos (puedes seleccionar varios)
                  <InfoTooltip texto='¿No ves tu tipo de archivo? Comprímelo en .zip y súbelo.' />
                </span>
              }
              ayuda={`PDF, Word, PowerPoint, Excel, TXT, ZIP o imágenes · hasta ${MAX_TAMANIO_MB} MB cada uno.`}
              iconoDe={iconoDeAdjunto}
            />
          )}

          {fuentes.link && (
            <Campo label='Links'>
              <div className='flex flex-col gap-1.5'>
                {links.map((link, i) => (
                  <div
                    key={i}
                    className='flex items-center gap-1.5'
                  >
                    <input
                      value={link}
                      onChange={(e) => actualizarLink(i, e.target.value)}
                      placeholder='https://...'
                      maxLength={LINK_MAX}
                      className={inputClasses}
                    />
                    {links.length > 1 && (
                      <button
                        type='button'
                        onClick={() => quitarLink(i)}
                        className='flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-neutral-500 hover:bg-white/[0.06] hover:text-neutral-200'
                      >
                        <i className='ti ti-x text-sm' />
                      </button>
                    )}
                  </div>
                ))}
                {links.length < LINKS_MAX && (
                  <button
                    type='button'
                    onClick={agregarLink}
                    className='self-start text-[11.5px] font-semibold text-acento hover:opacity-75'
                  >
                    <i className='ti ti-plus text-[12px]' /> Agregar otro link
                  </button>
                )}
              </div>
            </Campo>
          )}

          {fuentes.snippet && (
            <Campo
              label='Código'
              extra={
                <CharCounter
                  value={codigoSnippet}
                  max={SNIPPET_MAX}
                />
              }
            >
              <CodeEditor
                value={codigoSnippet}
                onChange={setCodigoSnippet}
                lenguaje={lenguajeSnippet}
                onLenguajeChange={setLenguajeSnippet}
              />
            </Campo>
          )}

          {error && (
            <p className='rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12px] text-red-400'>
              {error}
            </p>
          )}

          <div className='mt-1 flex justify-end gap-2'>
            <Button
              type='button'
              variant='ghost'
              onClick={intentarCerrar}
              disabled={enviando}
            >
              Cancelar
            </Button>
            <Button
              type='submit'
              variant='primary'
              loading={enviando}
              {...propsBloqueo}
            >
              Publicar
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmandoSalir}
        title='¿Descartar el material?'
        message='Tienes cambios sin publicar. Si sales ahora, se perderán.'
        confirmLabel='Descartar'
        cancelLabel='Seguir editando'
        danger
        onConfirm={descartar}
        onCancel={() => setConfirmandoSalir(false)}
      />
    </>
  );
}
