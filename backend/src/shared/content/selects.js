// Lo único que se necesita del autor de un contenido. Con `select` no se carga
// la fila completa de Usuario (correo, contrasena, etc.).
export const AUTOR_PUBLICO_SELECT = {
  id: true,
  perfil: { select: { nombre_usuario: true } },
};

// Igual que el anterior, más lo necesario para dibujar el personaje (avatar) del autor
export const AUTOR_CON_AVATAR_SELECT = {
  id: true,
  perfil: { select: { nombre_usuario: true, avatar: true } },
  usuario_carrera: {
    take: 1,
    select: { carrera: { select: { codigo: true } } },
  },
};

export function formatearAutorConAvatar(autor) {
  return {
    id: autor.id,
    nombre_usuario: autor.perfil?.nombre_usuario,
    avatar: autor.perfil?.avatar ?? null,
    carrera: autor.usuario_carrera?.[0]?.carrera ?? null,
  };
}