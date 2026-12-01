// Módulo al que pertenece el contenido reportado (tarjeta y detalle de "Mis
// reportes"). Cada módulo con su color. Un comentario toma el módulo de la
// publicación donde está (padre_tipo, desde el backend); sin padre conocido,
// queda en gris.
const GRIS = 'bg-white/[0.06] text-neutral-400';

const MODULOS = {
  hilo: {
    label: 'Foro por ramos',
    icono: 'ti-message-circle-2',
    clases: 'bg-emerald-400/10 text-emerald-400',
  },
  apunte: {
    label: 'Repositorio de materiales',
    icono: 'ti-books',
    clases: 'bg-blue-400/10 text-blue-400',
  },
  anuncio: {
    label: 'Anuncios oficiales',
    icono: 'ti-speakerphone',
    clases: 'bg-amber-400/10 text-amber-400',
  },
  obra: {
    label: 'Espacio creativo',
    icono: 'ti-palette',
    clases: 'bg-violet-400/10 text-violet-400',
  },
  parrafo: {
    label: 'Espacio creativo',
    icono: 'ti-palette',
    clases: 'bg-violet-400/10 text-violet-400',
  },
  producto: {
    label: 'Marketplace',
    icono: 'ti-shopping-bag',
    clases: 'bg-red-400/10 text-red-400',
  },
  proyecto: {
    label: 'Match de proyectos',
    icono: 'ti-rocket',
    clases: 'bg-orange-400/10 text-orange-400',
  },
  solicitud: {
    label: 'Match de proyectos',
    icono: 'ti-rocket',
    clases: 'bg-orange-400/10 text-orange-400',
  },
};

// { label, icono, clases, esComentario, tipo } — tipo: el de la publicación
// (para enlazarla en el detalle)
export function moduloDeReporte(reporte) {
  const esComentario = reporte.tipo_contenido === 'comentario';
  const tipo = esComentario ? reporte.padre_tipo : reporte.tipo_contenido;
  const modulo = MODULOS[tipo];

  if (!modulo) {
    return {
      label: 'Comentario',
      icono: 'ti-message-circle-2',
      clases: GRIS,
      esComentario,
      tipo: null,
    };
  }
  return { ...modulo, esComentario, tipo };
}