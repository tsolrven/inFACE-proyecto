//! búsqueda compartida (listados y guardados de materiales, foro y anuncios):
//! - interpretarBusqueda: decide si es búsqueda por hashtag (#) o por texto
//! - condicionTexto: condición SQL "alguna columna contiene el texto", sin
//!   distinguir mayúsculas ni tildes, conservando la ñ (igual que los hashtags)
//! - restringirIds: suma un filtro por ids a un where de Prisma

import { Prisma } from '@prisma/client';
import { normalizarHashtag } from '../hashtags/hashtags.validation.js';
import { filtroPorPrefijoHashtag } from '../hashtags/hashtags.service.js';
import { BUSQUEDA_MIN } from './busqueda.validation.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// Vocales con tilde, diéresis o acento grave -> sin marca. La ñ NO está:
// "año" y "ano" son palabras distintas (mismo criterio que normalizarHashtag).
const CON_TILDE = 'áéíóúüàèìòùÁÉÍÓÚÜÀÈÌÒÙ';
const SIN_TILDE = 'aeiouuaeiouAEIOUUAEIOU';

// Solo identificadores escritos en el código (ej. 'titulo', 'a.descripcion').
// Nunca debe llegar aquí texto del usuario: se insertan sin parámetro.
const IDENTIFICADOR_SQL = /^[a-z_]+(\.[a-z_]+)?$/;
// ────────────────────────────────────────────────────────────────────────────────────────
// '#calc' -> { tipo: 'hashtag', prefijo: 'calc' }
// 'Cálculo' -> { tipo: 'texto', texto: 'Cálculo' }
// vacío o más corto que BUSQUEDA_MIN -> null (no filtra)
function interpretarBusqueda(busqueda) {
  const valor = busqueda?.trim() ?? '';

  if (valor.startsWith('#')) {
    const prefijo = normalizarHashtag(valor); // quita '#', minúsculas, sin tildes
    return prefijo.length >= BUSQUEDA_MIN
      ? { tipo: 'hashtag', prefijo }
      : null;
  }

  return valor.length >= BUSQUEDA_MIN ? { tipo: 'texto', texto: valor } : null;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// mismo tratamiento a ambos lados de la comparación
function sinTildes(expr) {
  return Prisma.sql`lower(translate(${expr}, ${CON_TILDE}, ${SIN_TILDE}))`;
}

// % y _ son comodines de LIKE; \ es el carácter de escape
function escaparLike(texto) {
  return texto.replace(/[\\%_]/g, '\\$&');
}

// (col1 LIKE '%texto%' OR col2 LIKE '%texto%' ...) sin mayúsculas ni tildes.
// Una columna NULL (ej. descripción vacía) simplemente no coincide.
function condicionTexto(columnas, texto) {
  const patron = sinTildes(`%${escaparLike(texto)}%`);

  const condiciones = columnas.map((columna) => {
    if (!IDENTIFICADOR_SQL.test(columna)) {
      throw new Error(`Identificador SQL inválido en búsqueda: ${columna}`);
    }
    return Prisma.sql`${sinTildes(Prisma.raw(columna))} LIKE ${patron} ESCAPE '\\'`;
  });

  return Prisma.sql`(${Prisma.join(condiciones, ' OR ')})`;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Suma una condición al AND de un where de Prisma sin pisar las existentes
// (ej. tipo_archivo y búsqueda filtran ambos por id; ?hashtag= y "#prefijo"
// filtran ambos por hashtags).
function restringirWhere(where, condicion) {
  where.AND = [...[].concat(where.AND ?? []), condicion];
}

function restringirIds(where, ids) {
  restringirWhere(where, { id: { in: ids } });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Suma la búsqueda (ya interpretada) al where de un listado de contenidos con
// hashtags. `buscarIdsPorTexto(texto)` lo pone cada módulo: sabe qué columnas
// de SU tabla se buscan. Devuelve false si ya se sabe que no habrá resultados.
async function aplicarBusqueda(where, consulta, buscarIdsPorTexto) {
  if (consulta?.tipo === 'hashtag') {
    restringirWhere(where, {
      hashtags: filtroPorPrefijoHashtag(consulta.prefijo),
    });
  } else if (consulta?.tipo === 'texto') {
    const ids = await buscarIdsPorTexto(consulta.texto);
    if (ids.length === 0) return false;
    restringirIds(where, ids);
  }
  return true;
}

// ────────────────────────────────────────────────────────────────────────────────────────
// Palabras que no ayudan a encontrar nada (sin tildes, como las compara
// normalizarHashtag).
const PALABRAS_VACIAS = new Set([
  'de',
  'la',
  'el',
  'los',
  'las',
  'del',
  'en',
  'y',
  'a',
  'para',
  'con',
  'por',
  'un',
  'una',
  'que',
]);

// Quita las palabras vacías y las repetidas (sin distinguir mayúsculas ni
// tildes). Una palabra con # nunca es vacía ni repite a la misma sin #: busca
// solo en los hashtags. Si no queda nada que buscar («para», «el c»), devuelve
// las palabras originales.
function quitarPalabrasVacias(palabras) {
  const vistas = new Set();
  const utiles = palabras.filter((palabra) => {
    const esHashtag = palabra.startsWith('#');
    const normalizada = normalizarHashtag(palabra);
    if (!esHashtag && PALABRAS_VACIAS.has(normalizada)) return false;

    const clave = esHashtag ? `#${normalizada}` : normalizada;
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });

  const quedaAlgo = utiles.some(
    (palabra) => normalizarHashtag(palabra).length >= BUSQUEDA_MIN,
  );
  return quedaAlgo ? utiles : palabras;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Búsqueda por palabras de materiales, foro y anuncios: listados, guardados y
// sus grupos de la búsqueda global. Cada palabra debe aparecer (AND): en el
// texto que decide `buscarIdsPorTexto` o como comienzo de un hashtag, así no
// hace falta escribir #. Una palabra con # busca solo en los hashtags. Las más
// cortas que BUSQUEDA_MIN se ignoran y, si no queda ninguna, no hay resultados.
// Hasta MAX_PALABRAS (cada palabra es una consulta), contadas después de
// quitar las vacías y las repetidas: si no, «apuntes de la clase de cálculo»
// gasta el tope antes de llegar a «cálculo».
const MAX_PALABRAS = 5;

async function aplicarBusquedaPorPalabras(where, busqueda, buscarIdsPorTexto) {
  const palabras = quitarPalabrasVacias(
    (busqueda ?? '').trim().split(/\s+/).filter(Boolean),
  );
  if (palabras.length === 0) return true;

  let aplicadas = 0;
  for (const palabra of palabras) {
    if (aplicadas === MAX_PALABRAS) break;
    const prefijo = normalizarHashtag(palabra); // sin '#', minúsculas, sin tildes
    if (prefijo.length < BUSQUEDA_MIN) continue;
    const porHashtag = { hashtags: filtroPorPrefijoHashtag(prefijo) };

    if (palabra.startsWith('#')) {
      restringirWhere(where, porHashtag);
    } else {
      const ids = await buscarIdsPorTexto(palabra);
      restringirWhere(
        where,
        ids.length > 0 ? { OR: [{ id: { in: ids } }, porHashtag] } : porHashtag,
      );
    }
    aplicadas += 1;
  }
  return aplicadas > 0;
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  interpretarBusqueda,
  sinTildes,
  condicionTexto,
  restringirWhere,
  restringirIds,
  aplicarBusqueda,
  aplicarBusquedaPorPalabras,
};