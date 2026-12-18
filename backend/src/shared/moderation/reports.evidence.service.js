import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';
import { NotFoundError } from '../../errors/appError.js';
import logger from '../../lib/logger.js';
import { obtenerEntradaRegistro } from '../content/contentRegistry.js';
import { copiarContenido, huellaDeCopia } from '../content/copiaContenido.js';
import {
  borrarArchivosFisicos,
  prepararDescarga,
  prepararVista,
} from '../files/files.service.js';
import { tituloDeCopia } from './reports.closure.js';

const DIA_MS = 24 * 60 * 60 * 1000;

// Días que se conservan los archivos de un contenido reportado desde que se
// cierra su último reporte. La copia escrita se conserva como historial.
const DIAS_CONSERVACION_EVIDENCIA = 30;

// En desarrollo se puede acortar con EVIDENCIA_DIAS_CONSERVACION (ej. 0). En
// producción SIEMPRE rige la constante.
function diasConservacion() {
  if (process.env.NODE_ENV === 'production') return DIAS_CONSERVACION_EVIDENCIA;
  const crudo = process.env.EVIDENCIA_DIAS_CONSERVACION;
  if (crudo === undefined || crudo.trim() === '') {
    return DIAS_CONSERVACION_EVIDENCIA;
  }
  const dias = Number(crudo);
  return Number.isInteger(dias) && dias >= 0 ? dias : DIAS_CONSERVACION_EVIDENCIA;
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Cómo está hoy un contenido, para compararlo con sus copias. null si ya no
// existe (o si es un comentario eliminado, que conserva su fila).
async function obtenerEstadoActual(tipo_contenido, contenido_id) {
  const entrada = obtenerEntradaRegistro(tipo_contenido);
  const [fila, actual] = await Promise.all([
    prisma[entrada.modelName].findUnique({ where: { id: contenido_id } }),
    copiarContenido(tipo_contenido, contenido_id),
  ]);
  if (!fila || !actual) return null;
  if (entrada.eliminadoField && fila[entrada.eliminadoField]) return null;
  return {
    huella: huellaDeCopia(tituloDeCopia(entrada, fila), actual.copia),
    editado_en: fila.editado_en ?? null, // el proyecto no lo tiene
  };
}

// ¿Cambió desde que se hizo este reporte? null si no se puede saber: ya no
// existe, o el reporte es anterior a que se guardara la copia.
function cambioDesde(reporte, actual) {
  const { titulo, copia } = reporte.contenido_snapshot ?? {};
  if (!actual || !copia) return null;
  if (huellaDeCopia(titulo, copia) !== actual.huella) return true;
  // más allá del tope no se puede comparar el texto: decide la fecha
  return (
    copia.recortado && !!actual.editado_en && actual.editado_en > reporte.creado_en
  );
}

// Para la cola: si cambió después de alguno de estos reportes.
async function fueEditadoTrasReportes(tipo_contenido, contenido_id, reportes) {
  if (!reportes.some((r) => r.contenido_snapshot?.copia)) return false;
  const actual = await obtenerEstadoActual(tipo_contenido, contenido_id);
  return reportes.some((r) => cambioDesde(r, actual) === true);
}

// Versiones reportadas de un contenido, de la más reciente a la más antigua.
// Los reportes hechos sobre la misma versión comparten una sola entrada.
// `reporte_id`: con cuál pedir sus archivos (ver buscarArchivoDeEvidencia).
async function obtenerVersionesReportadas(
  tipo_contenido,
  contenido_id,
  reportes,
) {
  const conCopia = reportes.filter((r) => r.contenido_snapshot?.copia);
  if (conCopia.length === 0) return [];

  const actual = await obtenerEstadoActual(tipo_contenido, contenido_id);
  const versiones = new Map();
  for (const r of conCopia) {
    const s = r.contenido_snapshot;
    const huella = huellaDeCopia(s.titulo, s.copia);
    if (!versiones.has(huella)) {
      versiones.set(huella, {
        reporte_id: r.id,
        titulo: s.titulo,
        copia: s.copia,
        archivos_borrados_en: s.archivos_borrados_en ?? null,
        editado_despues: cambioDesde(r, actual),
        reportes: [],
      });
    }
    versiones.get(huella).reportes.push(r.id);
  }
  return [...versiones.values()];
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Un archivo tal como estaba al reportar, aunque ya no esté en la publicación.
// Solo se llega desde rutas de superadmin.
async function buscarArchivoDeEvidencia(reporte_id, archivo_id) {
  const reporte = await prisma.reporte.findUnique({
    where: { id: reporte_id },
    select: { contenido_snapshot: true },
  });
  const { copia, rutas } = reporte?.contenido_snapshot ?? {};
  const datos = copia?.archivos.find((a) => a.id === archivo_id);
  const ruta_url = rutas?.[archivo_id];
  if (!datos || !ruta_url) throw new NotFoundError('Archivo');
  return { ...datos, ruta_url };
}

async function verArchivoDeEvidencia(reporte_id, archivo_id) {
  return prepararVista(await buscarArchivoDeEvidencia(reporte_id, archivo_id));
}

// No suma al contador de descargas de la publicación.
async function descargarArchivoDeEvidencia(reporte_id, archivo_id) {
  return prepararDescarga(
    await buscarArchivoDeEvidencia(reporte_id, archivo_id),
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Libera los archivos de los contenidos cuyo último reporte se cerró hace más
// del plazo. Los que siguen publicados no se borran: solo dejan de retenerse.
// Idempotente: sin `rutas`, un reporte no se vuelve a procesar.
async function limpiarEvidenciaVencida() {
  const limite = new Date(Date.now() - diasConservacion() * DIA_MS);
  const vencidos = await prisma.$queryRaw`
    SELECT tipo_contenido, contenido_id
    FROM reportes
    GROUP BY tipo_contenido, contenido_id
    HAVING BOOL_OR(jsonb_typeof(contenido_snapshot -> 'rutas') = 'object')
      AND BOOL_AND(estado <> 'pendiente')
      AND MAX(revisado_en) <= ${limite}`;

  let procesados = 0;
  for (const { tipo_contenido, contenido_id } of vencidos) {
    try {
      const rutas = await prisma.$transaction(async (tx) => {
        const reportes = await tx.reporte.findMany({
          where: {
            tipo_contenido,
            contenido_id,
            contenido_snapshot: { not: Prisma.AnyNull },
          },
          select: { id: true, contenido_snapshot: true },
        });
        const liberadas = new Set();
        for (const { id, contenido_snapshot } of reportes) {
          const { rutas, ...resto } = contenido_snapshot;
          if (!rutas) continue;
          Object.values(rutas).forEach((ruta) => liberadas.add(ruta));
          await tx.reporte.update({
            where: { id },
            data: {
              contenido_snapshot: {
                ...resto,
                archivos_borrados_en: new Date().toISOString(),
              },
            },
          });
        }
        return [...liberadas];
      });

      const publicados = await prisma.archivo.findMany({
        where: { ruta_url: { in: rutas } },
        select: { ruta_url: true },
      });
      const enUso = new Set(publicados.map((a) => a.ruta_url));
      await borrarArchivosFisicos(
        rutas.filter((r) => !enUso.has(r)).map((ruta_url) => ({ ruta_url })),
      );
      procesados++;
    } catch (error) {
      logger.error('No se pudo liberar la evidencia de un contenido', {
        tipo_contenido,
        contenido_id,
        error: error.message,
      });
    }
  }
  return procesados;
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  fueEditadoTrasReportes,
  obtenerVersionesReportadas,
  verArchivoDeEvidencia,
  descargarArchivoDeEvidencia,
  limpiarEvidenciaVencida,
};