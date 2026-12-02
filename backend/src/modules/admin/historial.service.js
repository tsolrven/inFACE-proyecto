import { prisma } from '../../config/configDb.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';

// Acciones administrativas, de la más reciente a la más antigua. Solo lo ven
// los superadmins (el router de /api/admin ya lo exige).
async function listarHistorialAdmin({ tipo, pagina, limite }) {
  const where = tipo ? { tipo } : {};
  const [items, total] = await Promise.all([
    prisma.accionAdmin.findMany({
      where,
      orderBy: [{ creado_en: 'desc' }, { id: 'asc' }],
      skip: (pagina - 1) * limite,
      take: limite,
      include: {
        admin: { select: AUTOR_PUBLICO_SELECT },
        afectado: { select: AUTOR_PUBLICO_SELECT },
      },
    }),
    prisma.accionAdmin.count({ where }),
  ]);

  // solicitudes, cargos y flairs guardan solo carrera_id en el detalle: se
  // agrega su nombre (una consulta para toda la página; sirve también para
  // los registros antiguos)
  const idsCarrera = [
    ...new Set(items.map((a) => a.detalle?.carrera_id).filter(Boolean)),
  ];
  const carreras = idsCarrera.length
    ? await prisma.carrera.findMany({
      where: { id: { in: idsCarrera } },
      select: { id: true, nombre: true },
    })
    : [];
  const nombres = new Map(carreras.map((c) => [c.id, c.nombre]));

  return {
    items: items.map((a) => ({
      ...a,
      carrera_nombre: nombres.get(a.detalle?.carrera_id) ?? null,
    })),
    total,
  };
}

export { listarHistorialAdmin };