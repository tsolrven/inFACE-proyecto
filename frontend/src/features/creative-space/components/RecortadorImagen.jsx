import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ANCHO_MARCO = 420;
const SALIDA_MAX = 1600;

export default function RecortadorImagen({
  file,
  aspectos = [['Cuadrada', 1]],
  onAplicar,
  onCancelar,
}) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [aspecto, setAspecto] = useState(aspectos[0][1]);
  const [natural, setNatural] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const arrastre = useRef(null);
  const [error, setError] = useState(null);

  const anchoMarco = Math.min(ANCHO_MARCO, Math.round(window.innerWidth * 0.84));
  const altoMarco = Math.round(
    Math.min(anchoMarco / aspecto, window.innerHeight * 0.5),
  );
  const anchoReal = Math.round(altoMarco * aspecto);

  const base = natural
    ? Math.max(anchoReal / natural.w, altoMarco / natural.h)
    : 1;
  const escala = base * zoom;

  function limitar(p, esc = escala) {
    if (!natural) return p;
    const maxX = Math.max(0, (natural.w * esc - anchoReal) / 2);
    const maxY = Math.max(0, (natural.h * esc - altoMarco) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, p.x)),
      y: Math.min(maxY, Math.max(-maxY, p.y)),
    };
  }

  const posicion = limitar(pos);

  function cambiarZoom(nuevo) {
    const z = Math.min(4, Math.max(1, nuevo));
    setZoom(z);
    setPos((p) => limitar(p, base * z));
  }

  function alPulsar(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, pos: posicion };
  }
  function alMover(e) {
    if (!arrastre.current) return;
    setPos(
      limitar({
        x: arrastre.current.pos.x + e.clientX - arrastre.current.x,
        y: arrastre.current.pos.y + e.clientY - arrastre.current.y,
      }),
    );
  }
  function alSoltar() {
    arrastre.current = null;
  }

  async function aplicar() {
    if (!natural) return;
    try {
      await recortar();
    } catch {
      setError('No se pudo cortar la imagen. Prueba con otra.');
    }
  }

  async function recortar() {
    const sw = anchoReal / escala;
    const sh = altoMarco / escala;
    const sx = natural.w / 2 - posicion.x / escala - sw / 2;
    const sy = natural.h / 2 - posicion.y / escala - sh / 2;
    const reduccion = Math.min(1, SALIDA_MAX / Math.max(sw, sh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(sw * reduccion);
    canvas.height = Math.round(sh * reduccion);
    //* se lee del archivo y no de la dirección temporal, que puede haberse liberado ya
    const img = await createImageBitmap(file);
    canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    img.close?.();
    const esPng = file.type === 'image/png';
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, esPng ? 'image/png' : 'image/jpeg', 0.92),
    );
    if (!blob) return;
    const punto = file.name.lastIndexOf('.');
    const nombre = (punto > 0 ? file.name.slice(0, punto) : file.name) + (esPng ? '.png' : '.jpg');
    onAplicar(new File([blob], nombre, { type: blob.type }));
  }

  return createPortal(
    <div
      role='dialog'
      aria-label='Recortar imagen'
      className='fixed inset-0 z-[500] flex items-center justify-center bg-black/80 p-4'
    >
      <div className='flex max-h-full w-full max-w-[520px] flex-col items-center gap-4 overflow-y-auto rounded-[16px] border border-white/[0.09] bg-[#1A1A1F] p-5'>
        <div className='w-full'>
          <h3 className='text-[15px] font-bold text-neutral-100'>
            Cortar y ajustar
          </h3>
          <p className='text-[12px] text-neutral-500'>
            Arrastra la imagen para moverla y usa el control para acercarla.
          </p>
        </div>

        {aspectos.length > 1 && (
          <div className='flex w-full flex-wrap gap-1.5'>
            {aspectos.map(([etiqueta, valor]) => (
              <button
                key={etiqueta}
                type='button'
                onClick={() => {
                  setAspecto(valor);
                  setPos({ x: 0, y: 0 });
                }}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${aspecto === valor
                  ? 'border-pink-500/40 bg-pink-500/10 text-pink-300'
                  : 'border-white/[0.09] text-neutral-400 hover:text-neutral-100'
                  }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        )}

        <div
          onPointerDown={alPulsar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
          onWheel={(e) => cambiarZoom(zoom - e.deltaY * 0.002)}
          className='relative cursor-grab touch-none select-none overflow-hidden rounded-[8px] bg-black active:cursor-grabbing'
          style={{ width: anchoReal, height: altoMarco }}
        >
          <img
            src={url}
            alt=''
            draggable={false}
            onLoad={(e) =>
              setNatural({
                w: e.currentTarget.naturalWidth,
                h: e.currentTarget.naturalHeight,
              })
            }
            className='pointer-events-none absolute left-1/2 top-1/2 max-w-none'
            style={
              natural
                ? {
                  width: natural.w * escala,
                  height: natural.h * escala,
                  transform: `translate(calc(-50% + ${posicion.x}px), calc(-50% + ${posicion.y}px))`,
                }
                : { opacity: 0 }
            }
          />
          <div className='pointer-events-none absolute inset-0 rounded-[8px] ring-1 ring-inset ring-white/30' />
        </div>

        <div className='flex w-full items-center gap-3'>
          <i className='ti ti-zoom-out text-neutral-500' />
          <input
            type='range'
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => cambiarZoom(Number(e.target.value))}
            aria-label='Acercar'
            className='h-1.5 flex-1 cursor-pointer accent-pink-500'
          />
          <i className='ti ti-zoom-in text-neutral-500' />
        </div>

        {error && <p className='w-full text-[12px] text-red-400'>{error}</p>}

        <div className='flex w-full justify-end gap-2'>
          <button
            type='button'
            onClick={onCancelar}
            className='rounded-full px-4 py-2 text-[12.5px] font-semibold text-neutral-300 hover:bg-white/[0.07]'
          >
            Cancelar
          </button>
          <button
            type='button'
            onClick={aplicar}
            disabled={!natural}
            className='rounded-full bg-pink-500 px-5 py-2 text-[12.5px] font-semibold text-white hover:bg-pink-400 disabled:opacity-50'
          >
            Usar imagen
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}