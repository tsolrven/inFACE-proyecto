import { useEffect, useState } from 'react';
import { useImagenAutenticada } from '@/shared/post/images/useImagenAutenticada';

export const COLOR_BASE = { r: 236, g: 72, b: 153 };
export const rgba = (c, a) => `rgba(${c.r},${c.g},${c.b},${a})`;

function colorDominante(img) {
  const N = 24;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, N, N);
  const { data } = ctx.getImageData(0, 0, N, N);
  let r = 0;
  let g = 0;
  let b = 0;
  let peso = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    const sat = max === 0 ? 0 : (max - min) / max;
    const luz = max / 255;
    const w = 0.15 + sat * sat * 2 + (luz > 0.15 && luz < 0.9 ? 0.3 : 0);
    r += data[i] * w;
    g += data[i + 1] * w;
    b += data[i + 2] * w;
    peso += w;
  }
  if (!peso) return null;
  return { r: Math.round(r / peso), g: Math.round(g / peso), b: Math.round(b / peso) };
}

export function useColorPortada(archivoId, fallbackSrc = null) {
  const { data: urlAutenticada } = useImagenAutenticada(archivoId, {
    enabled: !!archivoId,
  });
  const url = urlAutenticada ?? fallbackSrc ?? null;
  const [resultado, setResultado] = useState({ url: null, color: null });

  useEffect(() => {
    if (!url) return undefined;
    let activo = true;
    const img = new Image();
    if (!url.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!activo) return;
      let color;
      try {
        color = colorDominante(img);
      } catch {
        color = null;
      }
      setResultado({ url, color });
    };
    img.onerror = () => {
      if (activo) setResultado({ url, color: null });
    };
    img.src = url;
    return () => {
      activo = false;
    };
  }, [url]);

  return resultado.url === url ? resultado.color : null;
}
