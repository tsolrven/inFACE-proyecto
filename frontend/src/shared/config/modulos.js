// Identidad visual de cada módulo: nombre, ruta, ícono y color.
// Es la única fuente de verdad: para cambiar el color o el ícono de un módulo
// en toda la plataforma, se cambia aquí.
//
// Las clases de color van escritas completas (no `bg-${color}-400`) porque
// Tailwind solo genera las clases que encuentra literalmente en el código.
//
//   color.texto     íconos y acentos de texto
//   color.fondo     fondo suave (ícono en tarjetas, chips)
//   color.borde     borde suave
//   color.barra     franja o barra sólida
//   color.contador  número de filtros activos
//   color.activo    botón activo (p. ej. Guardados)
//   color.acento    borde sólido (pestaña activa)
//   color.pildora   píldora de filtro activa
//   color.hoverBoton    hover del botón de publicar de la barra (con ! de Tailwind)
//   color.hoverTexto    hover de un ícono o botón de texto
//   color.tema      clase de los modales de crear/editar del módulo: el color
//                   de acento de formularios y del botón principal (index.css)
//   color.hex       el mismo color en hexadecimal, para estilos en línea
//                   (p. ej. la vista previa al compartir)
//   banner          fondo del ícono y degradado del banner de la página
//
// Ojo: `ti-message-circle-2` NO es el ícono del foro; se usa como contador de
// comentarios en las tarjetas de todos los módulos y no pertenece a este archivo.

export const MODULOS = {
  foro: {
    label: 'Foro por ramos',
    ruta: '/foro-por-ramos',
    icono: 'ti-messages',
    color: {
      hex: '#34D399',
      texto: 'text-emerald-400',
      fondo: 'bg-emerald-400/10',
      borde: 'border-emerald-400/25',
      barra: 'bg-emerald-400',
      contador: 'bg-emerald-400/15 text-emerald-400',
      activo: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-300',
      acento: 'border-emerald-400',
      pildora: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-400',
      hoverBoton:
        'enabled:hover:border-emerald-400/40! enabled:hover:bg-emerald-400/15 enabled:hover:text-emerald-300!',
      hoverTexto: 'enabled:hover:text-emerald-300',
      tema: 'acento-foro',
    },
    banner: {
      iconBg: 'bg-emerald-400/10 border-emerald-400/30',
      gradient:
        'linear-gradient(135deg, rgba(34,211,238,0.07) 0%, rgba(96,165,250,0.05) 100%)',
    },
  },
  materiales: {
    label: 'Repositorio de materiales',
    ruta: '/repositorio-materiales',
    icono: 'ti-books',
    color: {
      hex: '#22D3EE',
      texto: 'text-cyan-400',
      fondo: 'bg-cyan-400/10',
      borde: 'border-cyan-400/25',
      barra: 'bg-cyan-400',
      contador: 'bg-cyan-400/15 text-cyan-400',
      activo: 'border-cyan-400/40 bg-cyan-400/15 text-cyan-300',
      acento: 'border-cyan-400',
      pildora: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-400',
      hoverBoton:
        'enabled:hover:border-cyan-400/40! enabled:hover:bg-cyan-400/15 enabled:hover:text-cyan-300!',
      hoverTexto: 'enabled:hover:text-cyan-300',
      tema: 'acento-materiales',
    },
    banner: {
      iconBg: 'bg-cyan-400/10 border-cyan-400/30',
      gradient:
        'linear-gradient(135deg, rgba(96,165,250,0.07) 0%, rgba(129,140,248,0.05) 100%)',
    },
  },
  anuncios: {
    label: 'Anuncios oficiales',
    ruta: '/anuncios-oficiales',
    icono: 'ti-speakerphone',
    color: {
      hex: '#FBBF24',
      texto: 'text-amber-400',
      fondo: 'bg-amber-400/10',
      borde: 'border-amber-400/25',
      barra: 'bg-amber-400',
      contador: 'bg-amber-400/15 text-amber-400',
      activo: 'border-amber-400/40 bg-amber-400/15 text-amber-300',
      acento: 'border-amber-400',
      pildora: 'border-amber-400/30 bg-amber-400/10 text-amber-400',
      hoverBoton:
        'enabled:hover:border-amber-400/40! enabled:hover:bg-amber-400/15 enabled:hover:text-amber-300!',
      hoverTexto: 'enabled:hover:text-amber-300',
      tema: 'acento-anuncios',
    },
    banner: {
      iconBg: 'bg-amber-400/10 border-amber-400/30',
      gradient:
        'linear-gradient(135deg, rgba(251,191,36,0.07) 0%, rgba(251,146,60,0.05) 100%)',
    },
  },
  match: {
    label: 'Match de proyectos',
    ruta: '/match-proyectos',
    icono: 'ti-puzzle',
    color: {
      hex: '#FB923C',
      texto: 'text-orange-400',
      fondo: 'bg-orange-400/10',
      borde: 'border-orange-400/25',
      barra: 'bg-orange-400',
      contador: 'bg-orange-400/15 text-orange-400',
      activo: 'border-orange-400/40 bg-orange-400/15 text-orange-300',
      acento: 'border-orange-400',
      pildora: 'border-orange-400/30 bg-orange-400/10 text-orange-400',
      hoverBoton:
        'enabled:hover:border-orange-400/40! enabled:hover:bg-orange-400/15 enabled:hover:text-orange-300!',
      hoverTexto: 'enabled:hover:text-orange-300',
    },
    banner: {
      iconBg: 'bg-orange-400/10 border-orange-400/30',
      gradient:
        'linear-gradient(135deg, rgba(251,146,60,0.07) 0%, rgba(244,114,182,0.05) 100%)',
    },
  },
  creativo: {
    label: 'Espacio creativo',
    ruta: '/espacio-creativo',
    icono: 'ti-palette',
    color: {
      hex: '#A78BFA',
      texto: 'text-violet-400',
      fondo: 'bg-violet-400/10',
      borde: 'border-violet-400/25',
      barra: 'bg-violet-400',
      contador: 'bg-violet-400/15 text-violet-400',
      activo: 'border-violet-400/40 bg-violet-400/15 text-violet-300',
      acento: 'border-violet-400',
      pildora: 'border-violet-400/30 bg-violet-400/10 text-violet-400',
      hoverBoton:
        'enabled:hover:border-violet-400/40! enabled:hover:bg-violet-400/15 enabled:hover:text-violet-300!',
      hoverTexto: 'enabled:hover:text-violet-300',
    },
    banner: {
      iconBg: 'bg-violet-400/10 border-violet-400/30',
      gradient:
        'linear-gradient(135deg, rgba(167,139,250,0.07) 0%, rgba(244,114,182,0.05) 100%)',
    },
  },
  marketplace: {
    label: 'Marketplace',
    ruta: '/marketplace',
    icono: 'ti-shopping-bag',
    color: {
      hex: '#F87171',
      texto: 'text-red-400',
      fondo: 'bg-red-400/10',
      borde: 'border-red-400/25',
      barra: 'bg-red-400',
      contador: 'bg-red-400/15 text-red-400',
      activo: 'border-red-400/40 bg-red-400/15 text-red-300',
      acento: 'border-red-400',
      pildora: 'border-red-400/30 bg-red-400/10 text-red-400',
      hoverBoton:
        'enabled:hover:border-red-400/40! enabled:hover:bg-red-400/15 enabled:hover:text-red-300!',
      hoverTexto: 'enabled:hover:text-red-300',
    },
    banner: {
      iconBg: 'bg-red-400/10 border-red-400/30',
      gradient:
        'linear-gradient(135deg, rgba(248,113,113,0.07) 0%, rgba(251,146,60,0.05) 100%)',
    },
  },
};

// Colores de la plataforma (rosado) para los componentes compartidos que se
// usan fuera de un módulo o sin indicar uno.
const COLOR_PLATAFORMA = {
  hex: '#EC4899',
  texto: 'text-pink-500',
  fondo: 'bg-pink-500/10',
  borde: 'border-pink-500/25',
  barra: 'bg-pink-500',
  contador: 'bg-pink-500/15 text-pink-400',
  activo: 'border-pink-500/40 bg-pink-500/15 text-pink-300',
  acento: 'border-pink-500',
  pildora: 'border-pink-500/30 bg-pink-500/10 text-pink-400',
  hoverBoton:
    'enabled:hover:border-pink-500/40! enabled:hover:bg-pink-500/15 enabled:hover:text-pink-300!',
  hoverTexto: 'enabled:hover:text-pink-300',
};

// Clases de color de un módulo por su clave ('foro', 'materiales'...); sin
// clave o con una desconocida, las de la plataforma.
export function colorDeModulo(modulo) {
  return MODULOS[modulo]?.color ?? COLOR_PLATAFORMA;
}

// Props de ícono y color para el PageBanner de la página de un módulo.
// Para usar otro ícono (p. ej. el de una comunidad), pasar `icon` después:
//   <PageBanner {...bannerDeModulo('foro')} icon='ti-building' … />
export function bannerDeModulo(modulo) {
  const m = MODULOS[modulo];
  return {
    icon: m.icono,
    iconColor: m.color.texto,
    iconBg: m.banner.iconBg,
    gradient: m.banner.gradient,
  };
}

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

// Clave del módulo al que lleva un enlace interno ('/foro-por-ramos/…' →
// 'foro'), o null si no lleva a un módulo (p. ej. '/reglas' o sin enlace).
export function moduloDeEnlace(enlace) {
  if (!enlace) return null;
  const ruta = enlace.split(/[?#]/)[0];
  return (
    Object.keys(MODULOS).find(
      (clave) =>
        ruta === MODULOS[clave].ruta ||
        ruta.startsWith(`${MODULOS[clave].ruta}/`),
    ) ?? null
  );
}