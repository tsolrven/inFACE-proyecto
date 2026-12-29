import { prisma } from '../../config/configDb.js';
import {
  TIPOS_CARGO,
  filtroCargoVigente,
  hoyEnChile,
} from '../../shared/auth/cargos.js';
import { listarCargosPorVencer } from '../../shared/auth/cargosAvisos.service.js';
import { ESTADOS_REPORTE } from '../../shared/moderation/reports.constants.js';
import { TIPOS_CON_EFECTO } from '../../shared/moderation/sanctions.constants.js';
import { filtroVigente } from '../../shared/moderation/sanctions.service.js';

// Filtros de la lista de usuarios. El tablero del Inicio cuenta con las mismas
// funciones, así cada número coincide con la lista a la que lleva. Cada una
// devuelve ids sin repetir y sin cuentas anonimizadas.

const SIN_ANONIMIZAR = { anonimizado_en: null };
const unicos = (filas) => [...new Set(filas.map((f) => f.usuario_id))];

// con una restricción o suspensión en pie (la advertencia solo se registra)
async function sancionados() {
  return unicos(
    await prisma.sancion.findMany({
      where: {
        tipo: { in: TIPOS_CON_EFECTO },
        ...filtroVigente(new Date()),
        usuario: SIN_ANONIMIZAR,
      },
      select: { usuario_id: true },
    }),
  );
}

// autores de contenido con reportes pendientes (Reporte.contenido_autor_id no
// es una relación: las cuentas se revisan aparte)
async function reportados() {
  const autores = await prisma.reporte.findMany({
    where: {
      estado: ESTADOS_REPORTE.PENDIENTE,
      contenido_autor_id: { not: null },
    },
    distinct: ['contenido_autor_id'],
    select: { contenido_autor_id: true },
  });
  const usuarios = await prisma.usuario.findMany({
    where: {
      id: { in: autores.map((a) => a.contenido_autor_id) },
      ...SIN_ANONIMIZAR,
    },
    select: { id: true },
  });
  return usuarios.map((u) => u.id);
}

async function conCargo(tipo) {
  return unicos(
    await prisma.asignacionRol.findMany({
      where: {
        tipo,
        ...filtroCargoVigente(hoyEnChile()),
        usuario: SIN_ANONIMIZAR,
      },
      select: { usuario_id: true },
    }),
  );
}

// mismos cargos que reciben el aviso de vencimiento
async function porVencer() {
  const cargos = await listarCargosPorVencer();
  return [...new Set(cargos.map((c) => c.usuario.id))];
}

const FILTROS = {
  sancionados,
  reportados,
  cee: () => conCargo(TIPOS_CARGO.CEE),
  tutores: () => conCargo(TIPOS_CARGO.TUTOR),
  por_vencer: porVencer,
};

const FILTROS_USUARIO = Object.keys(FILTROS);

function idsDeFiltro(filtro) {
  return FILTROS[filtro]();
}

export { FILTROS_USUARIO, idsDeFiltro };