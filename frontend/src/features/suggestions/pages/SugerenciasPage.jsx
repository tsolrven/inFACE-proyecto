import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/shared/components/ui/Button';
import ArchivosInput from '@/shared/components/form/ArchivosInput';
import { useArchivosForm } from '@/shared/hooks/useArchivosForm';
import { subirArchivos } from '@/shared/api/archivos.api';
import { mensajeDeError } from '@/shared/lib/errores';
import {
  enviarSugerencia,
  TIPOS_SUGERENCIA,
  MENSAJE_MIN,
  MENSAJE_MAX,
  MAX_CAPTURAS,
  MAX_BYTES_CAPTURA,
  EXTENSIONES_CAPTURA,
} from '@/features/suggestions/api/sugerencias.api';

//* /sugerencias: la persona le cuenta al equipo una idea, un problema o un comentario
export default function SugerenciasPage() {
  const [tipo, setTipo] = useState('idea');
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [enviada, setEnviada] = useState(false);
  const [capturasFallidas, setCapturasFallidas] = useState(0);
  const capturas = useArchivosForm({
    max: MAX_CAPTURAS,
    maxBytes: MAX_BYTES_CAPTURA,
    extensiones: EXTENSIONES_CAPTURA,
    singular: 'imagen',
    plural: 'imágenes',
  });

  const largo = mensaje.trim().length;
  const valido = largo >= MENSAJE_MIN && largo <= MENSAJE_MAX;

  async function enviar(e) {
    e.preventDefault();
    if (!valido || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      const { id } = await enviarSugerencia({ tipo, mensaje: mensaje.trim() });
      const { fallidos } = capturas.nuevos.length
        ? await subirArchivos('sugerencia', id, capturas.nuevos)
        : { fallidos: [] };
      setCapturasFallidas(fallidos.length);
      setEnviada(true);
      setMensaje('');
      capturas.reiniciar();
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo enviar tu sugerencia.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      <div
        className='flex-shrink-0 border-b border-white/[0.07] px-[22px] pb-4 pt-[18px]'
        style={{
          background:
            'linear-gradient(135deg, rgba(251,191,36,0.07) 0%, rgba(244,114,182,0.04) 100%)',
        }}
      >
        <div className='flex items-center gap-3'>
          <span className='flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-xl text-amber-400'>
            <i className='ti ti-bulb' />
          </span>
          <div>
            <h1 className='text-[18px] font-bold text-neutral-100'>
              Sugerencias
            </h1>
            <p className='text-[12.5px] text-neutral-500'>
              Cuéntanos cómo mejorar InFACE
            </p>
          </div>
        </div>
      </div>
      <div className='flex-1 overflow-y-auto'>
        <div className='mx-auto w-full max-w-[640px] px-4 py-6'>
          {enviada ? (
            <div className='flex flex-col items-center rounded-[14px] border border-white/[0.07] bg-[#1A1A1F] px-6 py-12 text-center'>
              <i className='ti ti-circle-check mb-3 text-5xl text-emerald-400' />
              <h2 className='text-[16px] font-bold text-neutral-100'>
                ¡Gracias por tu sugerencia!
              </h2>
              <p className='mt-1.5 max-w-sm text-[13px] leading-relaxed text-neutral-400'>
                El equipo de InFACE la va a leer. Si necesitas una respuesta,
                escríbenos a los correos de la página de{' '}
                <Link to='/ayuda' className='text-pink-400 hover:underline'>
                  Ayuda
                </Link>
                .
              </p>
              {capturasFallidas > 0 && (
                <p className='mt-3 max-w-sm text-[12.5px] text-amber-400'>
                  Tu mensaje llegó, pero {capturasFallidas === 1
                    ? '1 imagen no se pudo subir'
                    : `${capturasFallidas} imágenes no se pudieron subir`}
                  . Puedes enviar otra sugerencia con las imágenes.
                </p>
              )}
              <Button
                variant='secondary'
                className='mt-5'
                onClick={() => setEnviada(false)}
              >
                Enviar otra
              </Button>
            </div>
          ) : (
            <form
              onSubmit={enviar}
              className='flex flex-col gap-5 rounded-[14px] border border-white/[0.07] bg-[#1A1A1F] p-5'
            >
              <p className='text-[13px] leading-relaxed text-neutral-400'>
                Lo que escribas le llega al equipo de InFACE junto con tu
                usuario. Para reportar contenido o a una persona, usa el botón
                de reportar de cada publicación.
              </p>

              <div>
                <span className='mb-2 block text-[12px] font-semibold text-neutral-300'>
                  ¿Qué quieres compartir?
                </span>
                <div className='flex flex-wrap gap-2'>
                  {TIPOS_SUGERENCIA.map((t) => (
                    <button
                      key={t.id}
                      type='button'
                      aria-pressed={tipo === t.id}
                      onClick={() => setTipo(t.id)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition ${tipo === t.id
                          ? 'border-pink-500/40 bg-pink-500/10 text-pink-300'
                          : 'border-white/[0.08] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
                        }`}
                    >
                      <i className={`ti ${t.icono}`} /> {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className='block'>
                <span className='mb-2 block text-[12px] font-semibold text-neutral-300'>
                  Tu mensaje
                </span>
                <textarea
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  maxLength={MENSAJE_MAX}
                  rows={7}
                  placeholder='Cuéntanos con detalle. Si es un problema, di en qué sección te pasó y qué hacías.'
                  className='w-full resize-y rounded-[10px] border border-white/[0.08] bg-[#121215] px-3 py-2.5 text-[13px] leading-relaxed text-neutral-100 outline-none placeholder:text-neutral-600 focus:border-pink-500/50'
                />
                <span className='mt-1 block text-right text-[11px] tabular-nums text-neutral-600'>
                  {largo}/{MENSAJE_MAX}
                </span>
              </label>

              <ArchivosInput
                control={capturas}
                label='Capturas de pantalla (opcional)'
                ayuda={`JPG, PNG o WEBP · hasta ${MAX_BYTES_CAPTURA / (1024 * 1024)} MB cada una. Solo las ve el equipo de InFACE.`}
                iconoDe={() => 'ti-photo'}
                textoOrden='Se subirán en este orden.'
              />

              {error && (
                <p className='rounded-[10px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-400'>
                  {error}
                </p>
              )}

              <div className='flex items-center justify-between gap-3'>
                <span className='text-[11.5px] text-neutral-600'>
                  {largo > 0 && largo < MENSAJE_MIN
                    ? `Escribe al menos ${MENSAJE_MIN} caracteres`
                    : ''}
                </span>
                <Button
                  type='submit'
                  variant='primary'
                  icon='ti-send'
                  loading={enviando}
                  disabled={!valido}
                >
                  Enviar sugerencia
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}