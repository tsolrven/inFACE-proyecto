//! Contenido reportado oculto para quien lo reportó. Solo afecta a esa
//! persona: para los demás todo sigue visible hasta que moderación decida.
import { prisma } from '../../config/configDb.js';
import { restringirWhere } from '../search/busqueda.helper.js';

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

// Suma al where de un listado la exclusión de lo reportado. Va en el where (no
// se filtra después) para que la paginación y el total sigan correctos.
async function excluirReportados(where, usuario_id, tipo_contenido) {
  const ids = await idsReportadosPor(usuario_id, tipo_contenido);
  if (ids.length > 0) restringirWhere(where, { id: { notIn: ids } });
}

export { idsReportadosPor, excluirReportados };