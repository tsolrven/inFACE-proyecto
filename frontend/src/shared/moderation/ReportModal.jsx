import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modal, { ModalHeader } from '@/shared/components/ui/Modal';
import Button from '@/shared/components/ui/Button';
import { MOTIVOS_REPORTE, obtenerMotivo } from './reportReasons';
import { reportar } from './reports.api';
import { useQueryClient } from '@tanstack/react-query';
import { mostrarToast } from '@/shared/stores/toastStore';

// Mensaje al enviar. Lo reportado se oculta para quien reporta
// (reportesOcultos.js en el backend).
const MENSAJE_ENVIADO = {
  comentario:
    'Gracias por avisarnos. Ocultamos este comentario para ti y nuestro equipo lo va a revisar.',
};
const MENSAJE_PUBLICACION =
  'Gracias por avisarnos. Ocultamos esta publicación para ti y nuestro equipo la va a revisar.';

// Aviso ANTES de enviar: no se puede deshacer. Un comentario no sale de un
// listado: queda su lugar en la conversación, sin el contenido.
const AVISO_OCULTAR = {
  comentario:
    'Dejarás de ver este comentario de forma permanente, aunque el reporte se descarte.',
};
const AVISO_OCULTAR_PUBLICACION =
  'Dejarás de ver esta publicación en tus listados de forma permanente, aunque el reporte se descarte.';
  
// onReportado: se llama tras enviar el reporte (el detalle lo usa para cerrarse).
export default function ReportModal({
  open,
  onClose,
  tipoContenido,
  contenidoId,
  onReportado,
}) {
  const [paso, setPaso] = useState('categorias');
  const [motivoSeleccionado, setMotivoSeleccionado] = useState(null);
  const [objetivo, setObjetivo] = useState(null);
  const [detalle, setDetalle] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const qc = useQueryClient();

  function resetYCerrar() {
    onClose();
    setTimeout(() => {
      setPaso('categorias');
      setMotivoSeleccionado(null);
      setObjetivo(null);
      setDetalle('');
      setError(null);
    }, 200);
  }

  function handleSeleccionarMotivo(value) {
    setMotivoSeleccionado(value);
    setError(null);
  }

  function handleContinuar() {
    const motivo = obtenerMotivo(motivoSeleccionado);
    if (motivo?.requiereObjetivo) {
      setPaso('objetivo');
    } else {
      handleEnviar();
    }
  }

  async function handleEnviar(objetivoElegido = objetivo) {
    const motivo = obtenerMotivo(motivoSeleccionado);
    if (motivo?.requiereDetalle && !detalle.trim()) {
      setError('Cuéntanos brevemente qué pasó para poder revisarlo.');
      return;
    }

    setEnviando(true);
    setError(null);
    try {
      await reportar(tipoContenido, contenidoId, {
        motivo: motivoSeleccionado,
        detalle: detalle.trim() || undefined,
        objetivo: objetivoElegido || undefined,
      });
      mostrarToast(MENSAJE_ENVIADO[tipoContenido] ?? MENSAJE_PUBLICACION);
      // lo reportado deja de aparecerle: se recargan los listados de ese tipo
      // (sus claves empiezan por el tipo), el Inicio y «Mis reportes». Menos el
      // detalle de lo recién reportado, que se está cerrando: si este reporte lo
      // puso en cuarentena, recargarlo mostraría el aviso de «en revisión». Un
      // comentario se recarga completo, para que se oculte en la conversación.
      const esSuDetalle = (consulta) =>
        tipoContenido !== 'comentario' &&
        consulta.queryKey.includes(contenidoId);
      qc.invalidateQueries({
        queryKey: [tipoContenido],
        predicate: (consulta) => !esSuDetalle(consulta),
      });
      qc.invalidateQueries({ queryKey: ['inicio'] });
      qc.invalidateQueries({ queryKey: ['guardados'] });
      qc.invalidateQueries({ queryKey: ['reporte'] });
      // la lista de comentarios de párrafos vive bajo la clave de la obra
      if (tipoContenido === 'comentario') {
        qc.invalidateQueries({ queryKey: ['obra', 'comentarios-parrafos'] });
      }
      resetYCerrar();
      onReportado?.();
      // ya cerrado, se olvida: si vuelve a entrar por enlace, se pide de nuevo
      setTimeout(() => {
        qc.removeQueries({
          queryKey: [tipoContenido],
          type: 'inactive',
          predicate: esSuDetalle,
        });
      }, 300);
    } catch (err) {
      setError(
        err.message || 'No se pudo enviar el reporte. Intenta de nuevo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  const motivoActivo = obtenerMotivo(motivoSeleccionado);
  const puedeContinuar = !!motivoSeleccionado;

  return (
    <Modal
      open={open}
      onClose={resetYCerrar}
      maxWidth='460px'
    >
      <ModalHeader onClose={resetYCerrar}>
        <span className='text-[15px] font-semibold text-neutral-100'>
          Reportar contenido
        </span>
      </ModalHeader>

      <div className='flex flex-col gap-4 p-5'>
        {paso === 'categorias' && (
          <>
            <div className='flex flex-col gap-1.5'>
              {MOTIVOS_REPORTE.map((motivo) => (
                <button
                  key={motivo.value}
                  type='button'
                  onClick={() => handleSeleccionarMotivo(motivo.value)}
                  className={`rounded-lg border px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                    motivoSeleccionado === motivo.value
                      ? 'border-pink-500/50 bg-pink-500/[0.08] text-neutral-100'
                      : 'border-white/[0.07] text-neutral-300 hover:border-white/[0.15] hover:bg-white/[0.03]'
                  }`}
                >
                  {motivo.label}
                </button>
              ))}
            </div>

            {motivoActivo && (
              <div className='rounded-lg bg-white/[0.03] px-3 py-2.5 text-[12.5px] leading-relaxed text-neutral-400'>
                <span className='font-semibold text-neutral-200'>
                  {motivoActivo.label}
                </span>
                <br />
                {motivoActivo.descripcion}
              </div>
            )}

            <textarea
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder={
                motivoActivo?.requiereDetalle
                  ? 'Cuéntanos qué pasó (obligatorio para este motivo)...'
                  : 'Detalles adicionales (opcional)...'
              }
              className='w-full resize-none rounded-lg border border-white/[0.07] bg-[#111114] px-3 py-2 text-[12.5px] text-neutral-100 outline-none placeholder-neutral-600 focus:border-pink-500/40'
            />

            <p className='text-[11.5px] text-neutral-600'>
              ¿No estás seguro si esto infringe las reglas?{' '}
              <Link
                to='/reglas'
                state={{ desdeReporte: true }}
                onClick={resetYCerrar}
                className='text-blue-400 hover:underline'
              >
                Revisa las Reglas de InFACE
              </Link>
              .
            </p>

            <p className='flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[12.5px] leading-relaxed text-amber-300'>
              <i className='ti ti-eye-off mt-1 flex-shrink-0' />
              <span>
                {AVISO_OCULTAR[tipoContenido] ?? AVISO_OCULTAR_PUBLICACION}
              </span>
            </p>

            {error && <p className='text-[12.5px] text-red-400'>{error}</p>}

            <div className='flex justify-end gap-2'>
              <Button
                variant='ghost'
                onClick={resetYCerrar}
                disabled={enviando}
              >
                Cancelar
              </Button>
              <Button
                variant='primary'
                onClick={handleContinuar}
                disabled={!puedeContinuar}
                loading={enviando}
              >
                {motivoActivo?.requiereObjetivo ? 'Siguiente' : 'Enviar'}
              </Button>
            </div>
          </>
        )}

        {paso === 'objetivo' && (
          <>
            <p className='text-[13px] text-neutral-300'>
              ¿Hacia quién es el acoso?
            </p>
            <div className='flex flex-col gap-1.5'>
              {[
                { value: 'propio', label: 'Hacia mí' },
                { value: 'tercero', label: 'Hacia otra persona' },
              ].map((opcion) => (
                <button
                  key={opcion.value}
                  type='button'
                  onClick={() => setObjetivo(opcion.value)}
                  className={`rounded-lg border px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                    objetivo === opcion.value
                      ? 'border-pink-500/50 bg-pink-500/[0.08] text-neutral-100'
                      : 'border-white/[0.07] text-neutral-300 hover:border-white/[0.15] hover:bg-white/[0.03]'
                  }`}
                >
                  {opcion.label}
                </button>
              ))}
            </div>

            {error && <p className='text-[12.5px] text-red-400'>{error}</p>}

            <div className='flex justify-end gap-2'>
              <Button
                variant='ghost'
                onClick={() => setPaso('categorias')}
                disabled={enviando}
              >
                Atrás
              </Button>
              <Button
                variant='primary'
                onClick={() => handleEnviar(objetivo)}
                disabled={!objetivo}
                loading={enviando}
              >
                Enviar
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
