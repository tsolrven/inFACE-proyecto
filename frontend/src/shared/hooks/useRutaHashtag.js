import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { rutaHashtag as armarRuta } from '@/shared/lib/hashtags';

const COMUNIDAD = /^\/comunidad\/([a-z]+)\/?$/;

// Carrera de la página desde la que se hace clic en un hashtag: la comunidad,
// o la de la página de un hashtag (para navegar de un # a otro sin perderla).
function carreraDeContexto(loc) {
  const comunidad = COMUNIDAD.exec(loc.pathname);
  if (comunidad) return comunidad[1];
  if (loc.pathname.startsWith('/hashtag/')) {
    return new URLSearchParams(loc.search).get('carrera');
  }
  return null;
}

// Devuelve rutaHashtag(tag, pestana, carreras). `carreras`: código o códigos
// de las carreras de la publicación (ramo.carreras en hilos y materiales,
// carrera.codigo en anuncios). Se usa la carrera de la página si la
// publicación pertenece a ella; si no, la de la publicación (perfil de alguien
// de otra carrera, enlace directo, notificación). Sin ninguna, la página del
// hashtag usa la carrera de quien mira. Dentro de un modal de detalle, la
// página es la de fondo.
export function useRutaHashtag() {
  const location = useLocation();
  const contexto = location.state?.backgroundLocation ?? location;
  const carrera = carreraDeContexto(contexto)?.toLowerCase() ?? null;

  return useCallback(
    (tag, pestana, carreras) => {
      const propias = [].concat(carreras ?? []).map((c) => c.toLowerCase());
      const elegida =
        carrera && (propias.length === 0 || propias.includes(carrera))
          ? carrera
          : (propias[0] ?? carrera);
      return armarRuta(tag, pestana, elegida);
    },
    [carrera],
  );
}