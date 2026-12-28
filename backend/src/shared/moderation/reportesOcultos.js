//! Contenido oculto por reportes:
//! - lo que una persona reportó: oculto solo para ella, para siempre.
//! - cuarentena: lo que acumula reportes pendientes de varias personas, oculto
//!   para todos (menos su autor y sus participantes, p. ej. integrantes de un
//!   proyecto) hasta que moderación cierre esos reportes.
//!   No se guarda: se calcula, así que se levanta sola al cerrarlos.
import { prisma } from '../../config/configDb.js';
import { restringirWhere } from '../search/busqueda.helper.js';
import {
  entraEnCuarentena,
  obtenerEntradaRegistro,
  obtenerPropietarioContenido,
} from '../content/contentRegistry.js';
import { esStaff } from '../auth/permissions.js';
import { ForbiddenError } from '../../errors/appError.js';

// Personas distintas con un reporte pendiente que ponen un contenido en
// cuarentena. Los perfiles nunca entran: una cuenta solo se sanciona a mano.
// Los anuncios tampoco (sinCuarentena en el registry).
const UMBRAL_CUARENTENA = 2;

// Ids de los contenidos de un tipo que el usuario reportó, en cualquier
// estado: lo reportado no vuelve a mostrarse aunque el reporte se descarte o
// se quite del historial (el reporte nunca se borra).
async function idsReportadosPor(usuario_id, tipo_contenido) {
  if (!usuario_id) return [];
  const filas = await prisma.reporte.findMany({
    where: { reportado_por: usuario_id, tipo_contenido },
    select: { contenido_id: true },
    distinct: ['contenido_id'],
  });
  return filas.map((f) => f.contenido_id);
}

// Ids de un tipo en cuarentena: reportes pendientes de UMBRAL_CUARENTENA o más
// personas distintas.
async function idsEnCuarentena(tipo_contenido) {
  if (!entraEnCuarentena(tipo_contenido)) return [];
  const filas = await prisma.$queryRaw`
    SELECT contenido_id
    FROM reportes
    WHERE tipo_contenido = ${tipo_contenido} AND estado = 'pendiente'
    GROUP BY contenido_id
    HAVING COUNT(DISTINCT reportado_por) >= ${UMBRAL_CUARENTENA}::int`;
  return filas.map((f) => f.contenido_id);
}

// Participa del contenido sin ser su autor (tipos con participantesWhere en
// el registry, hoy solo los integrantes de un proyecto).
async function esParticipante(tipo_contenido, contenido_id, usuario_id) {
  const { modelName, participantesWhere } =
    obtenerEntradaRegistro(tipo_contenido);
  if (!participantesWhere || !usuario_id) return false;
  const n = await prisma[modelName].count({
    where: { id: contenido_id, ...participantesWhere(usuario_id) },
  });
  return n > 0;
}

// Para listas planas (guardados, actividad, favoritos…): lo que el usuario
// reportó más lo que está en cuarentena.
async function idsOcultosPara(usuario_id, tipo_contenido) {
  const [reportados, cuarentena] = await Promise.all([
    idsReportadosPor(usuario_id, tipo_contenido),
    idsEnCuarentena(tipo_contenido),
  ]);
  return [...new Set([...reportados, ...cuarentena])];
}

// incluirCuarentena (el staff, en los listados): no excluye la cuarentena.
// Devuelve el Set de ids en cuarentena, para marcar los que sí se muestran
// (marcarCuarentena).
async function excluirReportados(
  where,
  usuario_id,
  tipo_contenido,
  { incluirCuarentena = false } = {},
) {
  const [reportados, cuarentena] = await Promise.all([
    idsReportadosPor(usuario_id, tipo_contenido),
    idsEnCuarentena(tipo_contenido),
  ]);

  if (reportados.length > 0) {
    restringirWhere(where, { id: { notIn: reportados } });
  }
  if (cuarentena.length > 0 && !incluirCuarentena) {
    const { ownerField, participantesWhere } =
      obtenerEntradaRegistro(tipo_contenido);
    restringirWhere(
      where,
      usuario_id
        ? {
          OR: [
            { id: { notIn: cuarentena } },
            { [ownerField]: usuario_id },
            ...(participantesWhere ? [participantesWhere(usuario_id)] : []),
          ],
        }
        : { id: { notIn: cuarentena } },
    );
  }
  return new Set(cuarentena);
}

// Agrega en_cuarentena a cada elemento de un listado. Quien lo recibe es
// alguien que puede verlo: el staff, su autor o un participante.
function marcarCuarentena(items, cuarentena) {
  return items.map((i) => ({ ...i, en_cuarentena: cuarentena.has(i.id) }));
}

// Detalle (enlace directo) de algo en cuarentena. Va en el controlador, antes
// de cargar el detalle. Devuelve true si quien mira puede verlo, con un aviso:
// su autor, quien participa o el staff. Al resto, 403.
// Si el contenido no existe no tiene reportes pendientes (se cierran al
// eliminarlo): devuelve false y el servicio responde su 404 de siempre.
async function revisarCuarentena(tipo_contenido, contenido_id, usuario) {
  if (!entraEnCuarentena(tipo_contenido)) return false;
  const pendientes = await prisma.reporte.findMany({
    where: { tipo_contenido, contenido_id, estado: 'pendiente' },
    select: { reportado_por: true },
    distinct: ['reportado_por'],
  });
  if (pendientes.length < UMBRAL_CUARENTENA) return false;

  const autor_id = await obtenerPropietarioContenido(
    tipo_contenido,
    contenido_id,
  );
  if (autor_id === usuario?.id) return true;
  if (await esParticipante(tipo_contenido, contenido_id, usuario?.id)) {
    return true;
  }
  if (esStaff(usuario?.rol)) return true;

  throw new ForbiddenError(
    'Este contenido está en revisión por moderación y no está disponible por ahora.',
  );
}

// Para un conjunto de ids de un tipo: cuáles no ve quien consulta y por qué
// ('reportado' o 'cuarentena'), con las reglas de excluirReportados (su autor
// y sus participantes ven lo suyo en cuarentena). Para mostrar un aviso en
// lugar del contenido, no para filtrar listados.
async function motivosOcultos(usuario_id, tipo_contenido, ids) {
  const motivos = new Map();
  if (ids.length === 0) return motivos;

  const [reportados, cuarentena] = await Promise.all([
    idsReportadosPor(usuario_id, tipo_contenido),
    idsEnCuarentena(tipo_contenido),
  ]);
  const setReportados = new Set(reportados);
  const setCuarentena = new Set(cuarentena);

  const enCuarentena = [];
  for (const id of ids) {
    if (setReportados.has(id)) motivos.set(id, 'reportado');
    else if (setCuarentena.has(id)) enCuarentena.push(id);
  }

  if (enCuarentena.length > 0) {
    const { modelName, ownerField, participantesWhere } =
      obtenerEntradaRegistro(tipo_contenido);
    const propios = usuario_id
      ? await prisma[modelName].findMany({
        where: {
          id: { in: enCuarentena },
          OR: [
            { [ownerField]: usuario_id },
            ...(participantesWhere ? [participantesWhere(usuario_id)] : []),
          ],
        },
        select: { id: true },
      })
      : [];
    const visibles = new Set(propios.map((f) => f.id));
    for (const id of enCuarentena) {
      if (!visibles.has(id)) motivos.set(id, 'cuarentena');
    }
  }
  return motivos;
}

export {
  UMBRAL_CUARENTENA,
  idsReportadosPor,
  idsEnCuarentena,
  idsOcultosPara,
  revisarCuarentena,
  excluirReportados,
  marcarCuarentena,
  motivosOcultos,
};