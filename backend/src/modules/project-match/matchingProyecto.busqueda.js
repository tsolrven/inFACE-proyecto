//! Búsqueda de proyectos. Cada palabra escrita debe aparecer en el título, la descripción,
//! el usuario o nombre del creador, o alguna categoría (etiqueta o su tipo).
//! Sin distinguir mayúsculas ni tildes.

import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';
import { condicionTexto } from '../../shared/search/busqueda.helper.js';

async function idsProyectosPorBusqueda(texto) {
  const palabras = texto.split(/\s+/).filter(Boolean).slice(0, 6);
  if (palabras.length === 0) return [];

  const condiciones = palabras.map(
    (palabra) => Prisma.sql`(
      ${condicionTexto(['pr.titulo_proyecto', 'pr.descripcion_proyecto', 'pf.nombre_usuario', 'pf.nombre_completo'], palabra)}
      OR EXISTS (
        SELECT 1 FROM "proyecto_etiquetas" pe
        JOIN "etiquetas" e ON e.id = pe.etiqueta_id
        JOIN "tipos_etiqueta" t ON t.id = e.tipo_etiqueta_id
        WHERE pe.proyecto_id = pr.id
          AND ${condicionTexto(['e.nombre_etiqueta', 't.nombre_tipo_etiqueta'], palabra)}
      )
    )`,
  );

  const filas = await prisma.$queryRaw`
    SELECT pr.id
    FROM "proyectos" pr
    LEFT JOIN "perfiles" pf ON pf.usuario_id = pr.creador_id
    WHERE ${Prisma.join(condiciones, ' AND ')}`;
  return filas.map((f) => f.id);
}

export { idsProyectosPorBusqueda };
