import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';

// Archivos de un contenido reportado que no se borran del disco aunque el autor
// los quite o elimine la publicación. Cada reporte guarda en su snapshot
// `rutas` ({ archivo_id: ruta_url }): mientras esa clave exista, son evidencia.
// limpiarEvidenciaVencida (reports.evidence.service.js) la quita al vencer.

// De esas rutas, las que algún reporte conserva.
async function rutasRetenidas(rutas) {
  if (rutas.length === 0) return new Set();
  const filas = await prisma.$queryRaw`
    SELECT DISTINCT e.value AS ruta
    FROM reportes r
    CROSS JOIN LATERAL jsonb_each_text(r.contenido_snapshot -> 'rutas') AS e
    WHERE jsonb_typeof(r.contenido_snapshot -> 'rutas') = 'object'
      AND e.value IN (${Prisma.join(rutas)})`;
  return new Set(filas.map((f) => f.ruta));
}

export { rutasRetenidas };