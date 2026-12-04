// Identidad visual de cada módulo: nombre, ruta, ícono y color.
// Es la única fuente de verdad: para cambiar el color o el ícono de un módulo
// en toda la plataforma, se cambia aquí.
//
// Las clases de color van escritas completas (no `bg-${color}-400`) porque
// Tailwind solo genera las clases que encuentra literalmente en el código.
//
// Ojo: `ti-message-circle-2` NO es el ícono del foro; se usa como contador de
// comentarios en las tarjetas de todos los módulos y no pertenece a este archivo.

export const MODULOS = {
  foro: {
    label: 'Foro por ramos',
    ruta: '/foro-por-ramos',
    icono: 'ti-messages',
    color: {
      texto: 'text-emerald-400',
      fondo: 'bg-emerald-400/10',
      borde: 'border-emerald-400/25',
      barra: 'bg-emerald-400',
    },
  },
  materiales: {
    label: 'Repositorio de materiales',
    ruta: '/repositorio-materiales',
    icono: 'ti-books',
    color: {
      texto: 'text-blue-400',
      fondo: 'bg-blue-400/10',
      borde: 'border-blue-400/25',
      barra: 'bg-blue-400',
    },
  },
  anuncios: {
    label: 'Anuncios oficiales',
    ruta: '/anuncios-oficiales',
    icono: 'ti-speakerphone',
    color: {
      texto: 'text-amber-400',
      fondo: 'bg-amber-400/10',
      borde: 'border-amber-400/25',
      barra: 'bg-amber-400',
    },
  },
  match: {
    label: 'Match de proyectos',
    ruta: '/match-proyectos',
    icono: 'ti-puzzle',
    color: {
      texto: 'text-orange-400',
      fondo: 'bg-orange-400/10',
      borde: 'border-orange-400/25',
      barra: 'bg-orange-400',
    },
  },
  creativo: {
    label: 'Espacio creativo',
    ruta: '/espacio-creativo',
    icono: 'ti-palette',
    color: {
      texto: 'text-violet-400',
      fondo: 'bg-violet-400/10',
      borde: 'border-violet-400/25',
      barra: 'bg-violet-400',
    },
  },
  marketplace: {
    label: 'Marketplace',
    ruta: '/marketplace',
    icono: 'ti-shopping-bag',
    color: {
      texto: 'text-red-400',
      fondo: 'bg-red-400/10',
      borde: 'border-red-400/25',
      barra: 'bg-red-400',
    },
  },
};

// Módulo al que pertenece cada tipo de contenido (los de reportes, guardados,
// etc.). Un párrafo es parte de una obra y una solicitud, de un proyecto.
const MODULO_POR_TIPO = {
  hilo: 'foro',
  apunte: 'materiales',
  anuncio: 'anuncios',
  proyecto: 'match',
  solicitud: 'match',
  obra: 'creativo',
  parrafo: 'creativo',
  producto: 'marketplace',
};

// Datos del módulo de un tipo de contenido, o null si no tiene módulo propio
// (p. ej. un comentario cuya publicación no se conoce).
export function moduloDeTipo(tipo) {
  return MODULOS[MODULO_POR_TIPO[tipo]] ?? null;
}