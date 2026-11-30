import { useLayoutEffect, useState } from 'react';

// Ancho (px) de un elemento, actualizado al cambiar de tamaño (abrir o cerrar
// el panel, plegar el menú, redimensionar). La primera medición es antes de
// pintar, para no mostrar un acomodo que cambia de golpe.
export function useAnchoElemento(ref) {
  const [ancho, setAncho] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setAncho(el.getBoundingClientRect().width);
    const observador = new ResizeObserver(([entrada]) =>
      setAncho(entrada.contentRect.width),
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [ref]);

  return ancho;
}