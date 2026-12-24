import { hoyEnChile, TIPOS_CARGO } from '../auth/cargos.js';
import { rolBase } from '../auth/permissions.js';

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


// Autor con lo necesario para sus chips (rol y cargos). OJO: trae el correo
// (de él sale el rol base del superadmin), así que NUNCA se devuelve tal cual:
// siempre pasa por formatearAutorConRol.
export const AUTOR_CON_ROL_SELECT = {
  ...AUTOR_PUBLICO_SELECT,
  rol: true,
  correo: true,
  anonimizado_en: true,
  // la vigencia por fecha se revisa al dar formato: depende del día
  cargos_asignados: {
    where: { revocada_en: null },
    select: {
      tipo: true,
      desde: true,
      hasta: true,
      carrera: { select: { codigo: true } },
    },
  },
};

// rol_base: 'estudiante' | 'docente' (el superadmin, el suyo; no se indica que
// modera) o null en una cuenta anonimizada. cargos: solo los vigentes hoy.
export function formatearAutorConRol(autor) {
  const publico = {
    id: autor.id,
    nombre_usuario: autor.perfil?.nombre_usuario,
  };
  if (autor.anonimizado_en) return { ...publico, rol_base: null, cargos: [] };

  const hoy = hoyEnChile();
  return {
    ...publico,
    rol_base: rolBase(autor),
    cargos: autor.cargos_asignados
      .filter((c) => c.desde <= hoy && c.hasta >= hoy)
      // el CEE primero
      .sort(
        (a, b) =>
          (b.tipo === TIPOS_CARGO.CEE) - (a.tipo === TIPOS_CARGO.CEE),
      )
      .map((c) => ({ tipo: c.tipo, carrera: c.carrera.codigo })),
  };
}
