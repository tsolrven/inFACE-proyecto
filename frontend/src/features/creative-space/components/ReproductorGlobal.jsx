import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import ImagenObra from '@/features/creative-space/components/ImagenObra';
import IconoPlay from '@/features/creative-space/components/IconoPlay';
import {
  useReproductorStore,
  pistaActual,
} from '@/features/creative-space/store/reproductorStore';
import { obtenerImagen } from '@/shared/api/archivos.api';
import {
  useColorPortada,
  COLOR_BASE,
  rgba,
} from '@/features/creative-space/hooks/useColorPortada';
import { rutas } from '@/features/creative-space/utils/espacios';

const formatearTiempo = (seg) => {
  if (!Number.isFinite(seg) || seg < 0) return '0:00';
  const m = Math.floor(seg / 60);
  const s = Math.floor(seg % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

function IconoSaltar({ atras = false }) {
  return (
    <svg
      viewBox='0 0 24 24'
      fill='currentColor'
      width='1em'
      height='1em'
      aria-hidden='true'
      style={atras ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d='M5 5.5v13a.8.8 0 0 0 1.25.66l9-6.5a.8.8 0 0 0 0-1.32l-9-6.5A.8.8 0 0 0 5 5.5zM17 5h2.5v14H17z' />
    </svg>
  );
}

const CLASES_RANGO =
  'h-1.5 cursor-pointer appearance-none rounded-full outline-none ' +
  '[&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none ' +
  '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white ' +
  '[&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full ' +
  '[&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white';

const rellenoRango = (porcentaje) => ({
  background: `linear-gradient(to right, #EC4899 ${porcentaje}%, rgba(255,255,255,0.14) ${porcentaje}%)`,
});

export default function ReproductorGlobal() {
  const pista = useReproductorStore(pistaActual);
  const hayCola = useReproductorStore((s) => s.cola.length > 1);
  const indice = useReproductorStore((s) => s.indice);
  const total = useReproductorStore((s) => s.cola.length);
  const reproduciendo = useReproductorStore((s) => s.reproduciendo);
  const expandido = useReproductorStore((s) => s.expandido);
  const { alternar, fijarReproduciendo, siguiente, anterior, cerrar, expandir, contraer } =
    useReproductorStore.getState();

  const audioRef = useRef(null);
  const [cargado, setCargado] = useState(null);
  const [fallo, setFallo] = useState(null);
  const [tiempo, setTiempo] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [volumen, setVolumen] = useState(1);

  const archivoId = pista?.archivoId ?? null;
  const color = useColorPortada(pista?.portadaId) ?? COLOR_BASE;
  const src = cargado?.archivoId === archivoId ? cargado.url : null;
  const cargando = !!archivoId && !src && fallo !== archivoId;

  useEffect(() => {
    if (!archivoId) return undefined;
    const control = new AbortController();
    let urlLocal = null;
    obtenerImagen(archivoId, control.signal)
      .then((blob) => {
        urlLocal = URL.createObjectURL(blob);
        setCargado({ archivoId, url: urlLocal });
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setFallo(archivoId);
      });
    return () => {
      control.abort();
      if (urlLocal) URL.revokeObjectURL(urlLocal);
    };
  }, [archivoId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    if (reproduciendo) {
      audio.play().catch(() => fijarReproduciendo(false));
    } else {
      audio.pause();
    }
  }, [src, reproduciendo, fijarReproduciendo]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volumen;
  }, [volumen, src]);

  useEffect(() => {
    if (!pista || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: pista.titulo,
        artist: pista.artista ?? '',
        album: 'inFACE',
      });
      navigator.mediaSession.setActionHandler('play', () => fijarReproduciendo(true));
      navigator.mediaSession.setActionHandler('pause', () => fijarReproduciendo(false));
      navigator.mediaSession.setActionHandler('nexttrack', siguiente);
      navigator.mediaSession.setActionHandler('previoustrack', anterior);
    } catch {
      // el navegador no soporta alguna de estas acciones
    }
  }, [pista, fijarReproduciendo, siguiente, anterior]);

  useEffect(() => () => useReproductorStore.getState().cerrar(), []);

  if (!pista) return null;

  const porcentaje = duracion > 0 ? (tiempo / duracion) * 100 : 0;
  const rutaObra = pista.obraId ? rutas.obra(pista.obraId) : null;

  function buscar(e) {
    const t = Number(e.target.value);
    if (audioRef.current) audioRef.current.currentTime = t;
    setTiempo(t);
  }

  return (
    <div
      role='region'
      aria-label='Reproductor de música'
      className='relative z-[250] flex-shrink-0 border-t border-white/[0.08] backdrop-blur'
      style={{
        background: `linear-gradient(90deg, ${rgba(color, 0.32)} 0%, rgba(23,23,27,0.97) 55%)`,
      }}
    >
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload='auto'
          onTimeUpdate={(e) => setTiempo(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuracion(e.currentTarget.duration)}
          onPlay={() => fijarReproduciendo(true)}
          onPause={() => {
            //* al terminar la pista el navegador también emite pause: no se confunde con pausa del usuario
            if (!audioRef.current?.ended) fijarReproduciendo(false);
          }}
          onEnded={siguiente}
          onError={() => setFallo(archivoId)}
        />
      )}

      {/* barra de progreso fina, solo en pantallas chicas */}
      <input
        type='range'
        min={0}
        max={duracion || 0}
        step={0.1}
        value={Math.min(tiempo, duracion || 0)}
        onChange={buscar}
        disabled={!src}
        aria-label='Progreso de la canción'
        style={rellenoRango(porcentaje)}
        className={`${CLASES_RANGO} block w-full !h-1 !rounded-none sm:hidden [&::-webkit-slider-thumb]:!h-0 [&::-webkit-slider-thumb]:!w-0 [&::-moz-range-thumb]:!h-0 [&::-moz-range-thumb]:!w-0`}
      />

      <div className='flex items-center gap-3 px-3 py-2 sm:px-4'>
        {/* portada y título */}
        <div className='flex min-w-0 flex-1 items-center gap-3 sm:w-[28%] sm:flex-none'>
          <button
            type='button'
            onClick={expandir}
            aria-label='Abrir reproductor en grande'
            title='Abrir en grande'
            className='group relative flex-shrink-0 rounded-[6px]'
          >
            <ImagenObra
              archivoId={pista.portadaId}
              icono='ti-music'
              className='h-11 w-11 rounded-[6px] bg-[#282830] shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
            >
              <span className='absolute inset-0 flex items-center justify-center bg-black/55 text-[16px] text-white opacity-0 transition-opacity group-hover:opacity-100'>
                <i className='ti ti-arrows-maximize' />
              </span>
            </ImagenObra>
          </button>
          <div className='min-w-0'>
            {rutaObra ? (
              <Link
                to={rutaObra}
                className='block truncate text-[13px] font-semibold text-neutral-100 hover:underline'
              >
                {pista.titulo}
              </Link>
            ) : (
              <span className='block truncate text-[13px] font-semibold text-neutral-100'>
                {pista.titulo}
              </span>
            )}
            <span className='block truncate text-[11.5px] text-neutral-500'>
              {fallo === archivoId
                ? 'No se pudo cargar el audio'
                : cargando
                  ? 'Cargando…'
                  : [pista.artista, hayCola ? `${indice + 1} de ${total}` : null]
                    .filter(Boolean)
                    .join(' · ')}
            </span>
          </div>
        </div>

        {/* controles y progreso */}
        <div className='flex flex-shrink-0 flex-col items-center gap-1 sm:flex-1'>
          <div className='flex items-center gap-2'>
            <button
              type='button'
              onClick={anterior}
              disabled={indice <= 0}
              aria-label='Canción anterior'
              className='hidden h-8 w-8 items-center justify-center rounded-full text-[18px] text-neutral-400 transition-colors hover:text-neutral-100 disabled:opacity-30 sm:flex'
            >
              <IconoSaltar atras />
            </button>
            <button
              type='button'
              onClick={alternar}
              disabled={fallo === archivoId}
              aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
              className='flex h-9 w-9 items-center justify-center rounded-full bg-pink-500 text-[16px] text-white shadow-md transition-transform hover:scale-105 hover:bg-pink-400 disabled:opacity-50'
            >
              {cargando ? (
                <i className='ti ti-loader-2 animate-spin' />
              ) : (
                <IconoPlay pausa={reproduciendo} />
              )}
            </button>
            <button
              type='button'
              onClick={siguiente}
              disabled={indice >= total - 1}
              aria-label='Canción siguiente'
              className='hidden h-8 w-8 items-center justify-center rounded-full text-[18px] text-neutral-400 transition-colors hover:text-neutral-100 disabled:opacity-30 sm:flex'
            >
              <IconoSaltar />
            </button>
          </div>
          <div className='hidden w-full max-w-[520px] items-center gap-2 text-[10.5px] tabular-nums text-neutral-500 sm:flex'>
            <span className='w-9 text-right'>{formatearTiempo(tiempo)}</span>
            <input
              type='range'
              min={0}
              max={duracion || 0}
              step={0.1}
              value={Math.min(tiempo, duracion || 0)}
              onChange={buscar}
              disabled={!src}
              aria-label='Progreso de la canción'
              style={rellenoRango(porcentaje)}
              className={`${CLASES_RANGO} w-full`}
            />
            <span className='w-9'>{formatearTiempo(duracion)}</span>
          </div>
        </div>

        {/* volumen y cerrar */}
        <div className='flex flex-shrink-0 items-center justify-end gap-2 sm:w-[28%]'>
          <div className='hidden items-center gap-2 md:flex'>
            <i
              className={`ti ${volumen === 0 ? 'ti-volume-off' : 'ti-volume'} text-[16px] text-neutral-500`}
            />
            <input
              type='range'
              min={0}
              max={1}
              step={0.05}
              value={volumen}
              onChange={(e) => setVolumen(Number(e.target.value))}
              aria-label='Volumen'
              style={rellenoRango(volumen * 100)}
              className={`${CLASES_RANGO} w-24 flex-shrink-0`}
            />
          </div>
          <button
            type='button'
            onClick={expandir}
            aria-label='Abrir en grande'
            title='Abrir en grande'
            className='flex h-8 w-8 items-center justify-center rounded-full text-[16px] text-neutral-400 transition-colors hover:bg-white/[0.07] hover:text-neutral-100'
          >
            <i className='ti ti-arrows-maximize' />
          </button>
          <button
            type='button'
            onClick={cerrar}
            aria-label='Cerrar reproductor'
            title='Cerrar reproductor'
            className='flex h-8 w-8 items-center justify-center rounded-full text-[16px] text-neutral-500 transition-colors hover:bg-white/[0.07] hover:text-neutral-100'
          >
            <i className='ti ti-x' />
          </button>
        </div>
      </div>

      {expandido && (
        <VistaGrande
          pista={pista}
          color={color}
          reproduciendo={reproduciendo}
          cargando={cargando}
          fallo={fallo === archivoId}
          tiempo={tiempo}
          duracion={duracion}
          porcentaje={porcentaje}
          volumen={volumen}
          indice={indice}
          total={total}
          onBuscar={buscar}
          onVolumen={setVolumen}
          onAlternar={alternar}
          onSiguiente={siguiente}
          onAnterior={anterior}
          onContraer={contraer}
          onCerrar={cerrar}
          rutaObra={rutaObra}
        />
      )}
    </div>
  );
}

function VistaGrande({
  pista,
  color,
  reproduciendo,
  cargando,
  fallo,
  tiempo,
  duracion,
  porcentaje,
  volumen,
  indice,
  total,
  onBuscar,
  onVolumen,
  onAlternar,
  onSiguiente,
  onAnterior,
  onContraer,
  onCerrar,
  rutaObra,
}) {
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key === 'Escape') onContraer();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [onContraer]);

  //* en un portal: la barra de abajo tiene un desenfoque que haría que "pantalla completa"
  //* se midiera contra la barra y no contra la ventana
  return createPortal(
    <div
      role='dialog'
      aria-label='Reproductor'
      className='fixed inset-0 z-[400] flex flex-col overflow-y-auto'
      style={{
        background: `linear-gradient(180deg, ${rgba(color, 0.8)} 0%, ${rgba(color, 0.25)} 55%, #121215 100%), #121215`,
      }}
    >
      <div className='flex items-center justify-between px-4 py-3'>
        <button
          type='button'
          onClick={onContraer}
          aria-label='Minimizar'
          title='Minimizar'
          className='flex h-10 w-10 items-center justify-center rounded-full text-[22px] text-white/80 transition hover:bg-white/10 hover:text-white'
        >
          <i className='ti ti-chevron-down' />
        </button>
        <span className='text-[12px] font-semibold uppercase tracking-wider text-white/60'>
          Reproduciendo
        </span>
        <button
          type='button'
          onClick={onCerrar}
          aria-label='Cerrar reproductor'
          title='Cerrar reproductor'
          className='flex h-10 w-10 items-center justify-center rounded-full text-[18px] text-white/80 transition hover:bg-white/10 hover:text-white'
        >
          <i className='ti ti-x' />
        </button>
      </div>

      <div className='mx-auto flex w-full max-w-[460px] flex-1 flex-col items-center justify-center gap-6 px-6 pb-10'>
        <ImagenObra
          archivoId={pista.portadaId}
          icono='ti-music'
          alt={`Portada de ${pista.titulo}`}
          className='aspect-square w-full max-w-[min(78vw,400px)] rounded-[10px] bg-[#282830] shadow-[0_24px_60px_rgba(0,0,0,0.55)]'
        />

        <div className='w-full text-center'>
          <h2 className='break-words text-[24px] font-extrabold leading-tight text-white sm:text-[28px]'>
            {pista.titulo}
          </h2>
          <p className='mt-1 text-[13px] text-white/60'>
            {fallo
              ? 'No se pudo cargar el audio'
              : [pista.artista, total > 1 ? `${indice + 1} de ${total}` : null]
                .filter(Boolean)
                .join(' · ')}
          </p>
          {rutaObra && (
            <Link
              to={rutaObra}
              onClick={onContraer}
              className='mt-2 inline-block text-[12px] font-semibold text-white/70 underline hover:text-white'
            >
              Ver publicación
            </Link>
          )}
        </div>

        <div className='w-full'>
          <input
            type='range'
            min={0}
            max={duracion || 0}
            step={0.1}
            value={Math.min(tiempo, duracion || 0)}
            onChange={onBuscar}
            aria-label='Progreso de la canción'
            style={rellenoRango(porcentaje)}
            className={`${CLASES_RANGO} w-full`}
          />
          <div className='mt-1 flex justify-between text-[11px] tabular-nums text-white/55'>
            <span>{formatearTiempo(tiempo)}</span>
            <span>{formatearTiempo(duracion)}</span>
          </div>
        </div>

        <div className='flex items-center gap-6'>
          <button
            type='button'
            onClick={onAnterior}
            disabled={indice <= 0}
            aria-label='Canción anterior'
            className='flex h-12 w-12 items-center justify-center rounded-full text-[26px] text-white/80 transition hover:text-white disabled:opacity-30'
          >
            <IconoSaltar atras />
          </button>
          <button
            type='button'
            onClick={onAlternar}
            disabled={fallo}
            aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
            className='flex h-16 w-16 items-center justify-center rounded-full bg-white text-[28px] text-black shadow-lg transition-transform hover:scale-105 disabled:opacity-50'
          >
            {cargando ? (
              <i className='ti ti-loader-2 animate-spin' />
            ) : (
              <IconoPlay pausa={reproduciendo} />
            )}
          </button>
          <button
            type='button'
            onClick={onSiguiente}
            disabled={indice >= total - 1}
            aria-label='Canción siguiente'
            className='flex h-12 w-12 items-center justify-center rounded-full text-[26px] text-white/80 transition hover:text-white disabled:opacity-30'
          >
            <IconoSaltar />
          </button>
        </div>

        <div className='flex w-full max-w-[240px] items-center gap-2'>
          <i className='ti ti-volume text-[16px] text-white/60' />
          <input
            type='range'
            min={0}
            max={1}
            step={0.05}
            value={volumen}
            onChange={(e) => onVolumen(Number(e.target.value))}
            aria-label='Volumen'
            style={rellenoRango(volumen * 100)}
            className={`${CLASES_RANGO} w-full`}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}