//* Cómo se ve cada grupo de resultados y a dónde lleva
export const GRUPOS = {
  usuarios: {
    etiqueta: 'Personas',
    icono: 'ti-users',
    ruta: (r) => `/perfil/usuario/${r.nombre_usuario}`,
  },
  obras: {
    etiqueta: 'Espacio creativo',
    icono: 'ti-palette',
    ruta: (r) => `/espacio-creativo/obra/${r.id}`,
  },
  proyectos: {
    etiqueta: 'Proyectos',
    icono: 'ti-rocket',
    ruta: (r) => `/match-proyectos?proyecto=${r.id}`,
  },
  materiales: {
    etiqueta: 'Materiales',
    icono: 'ti-books',
    ruta: (r) => `/repositorio-materiales/${r.id}`,
    modal: true,
  },
  foro: {
    etiqueta: 'Foro',
    icono: 'ti-messages',
    ruta: (r) => `/foro-por-ramos/${r.id}`,
    modal: true,
  },
  anuncios: {
    etiqueta: 'Anuncios',
    icono: 'ti-speakerphone',
    ruta: (r) => `/anuncios-oficiales/${r.id}`,
    modal: true,
  },
  marketplace: {
    etiqueta: 'Marketplace',
    icono: 'ti-shopping-bag',
    ruta: (r) => `/marketplace/producto/${r.id}`,
  },
};

