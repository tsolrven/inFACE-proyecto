export const ROLES = {
  ESTUDIANTE: 'estudiante',
  DOCENTE: 'docente', // sin carrera: entra a lo académico por las comunidades
  SUPERADMIN: 'superadmin',
};

// Nombre visible de cada rol. «docente» se muestra como «Personal
// institucional» (académicos, jefaturas de carrera y funcionarios); en la base
// de datos el valor sigue siendo 'docente'.
export const ROL_LABEL = {
  [ROLES.ESTUDIANTE]: 'Estudiante',
  [ROLES.DOCENTE]: 'Personal institucional',
  [ROLES.SUPERADMIN]: 'Superadmin',
};

// Nombre visible de cada tipo de cargo
export const CARGO_LABEL = { cee: 'CEE', tutor: 'Tutor' };

// Rol base (estudiante | docente) que entrega el backend en la sesión y en el
// perfil público. El superadmin hereda los permisos de su rol base.
export function rolBase(usuario) {
  return usuario?.rol_base ?? usuario?.rol ?? null;
}

export function esDocenteBase(usuario) {
  return rolBase(usuario) === ROLES.DOCENTE;
}

const ROLES_STAFF = [ROLES.SUPERADMIN];

export function esStaff(rol) {
  return ROLES_STAFF.includes(rol);
}

// Cualquier usuario autenticado crea, edita lo propio, vota y comenta. El
// superadmin también: además modera (ver esStaff).
export function puedeEscribir(usuario) {
  return !!usuario;
}

export function puedeEditar(usuario, autorId) {
  return puedeEscribir(usuario) && usuario.id === autorId;
}

export function puedeEliminar(usuario, autorId) {
  return !!usuario && (usuario.id === autorId || esStaff(usuario.rol));
}

// Cargo vigente (CEE o tutor) del usuario en una carrera. `usuario.cargos`
// viene del login y de /auth/me: [{ tipo, carrera_id, hasta }]. El backend
// es la autoridad; esto solo decide qué botones se muestran.
export function tieneCargoEn(usuario, carreraId) {
  return (
    !!carreraId && (usuario?.cargos ?? []).some((c) => c.carrera_id === carreraId)
  );
}