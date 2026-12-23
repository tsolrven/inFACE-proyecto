import { prisma } from '../../config/configDb.js';
import { NotFoundError } from '../../errors/appError.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';
import { TIPOS_ACCION_ADMIN } from '../../shared/moderation/adminActions.js';
import { obtenerSancion } from '../../shared/moderation/sanctions.service.js';

// La copia del contenido eliminado puede ser larga: no va en el listado.
const sinCopia = ({ copia: _omitida, ...resto }) => resto;

// Tipos que se filtran juntos. La ficha del usuario usa «eliminaciones».
const GRUPOS_HISTORIAL = Object.freeze({
  eliminaciones: [
    TIPOS_ACCION_ADMIN.CONTENIDO_ELIMINADO,
    TIPOS_ACCION_ADMIN.COMENTARIO_ELIMINADO,
  ],
});

// Acciones administrativas, de la más reciente a la más antigua. Solo lo ven
// los superadmins (el router de /api/admin ya lo exige).
//   grupo:    varios tipos a la vez (GRUPOS_HISTORIAL)
//   afectado: solo las acciones sobre esa persona
async function listarHistorialAdmin({ tipo, grupo, afectado, pagina, limite }) {
  const where = {
    ...(tipo && { tipo }),
    ...(grupo && { tipo: { in: GRUPOS_HISTORIAL[grupo] } }),
    ...(afectado && { afectado_id: afectado }),
  };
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
      detalle: a.detalle && sinCopia(a.detalle),
      carrera_nombre: nombres.get(a.detalle?.carrera_id) ?? null,
    })),
    total,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Lo que la acción no guarda y hay que leer de su entidad, según el tipo. Las
// solicitudes no lo necesitan: su detalle tiene su propio endpoint.
const CONTEXTO = {
  // sanción aplicada o revocada: motivo, término y estado actual
  sancion: async ({ entidad_id }) => ({
    sancion: await obtenerSancion(entidad_id),
  }),
  // cargo revocado: el motivo no se copia al historial
  cargo: async ({ entidad_id }) => ({
    cargo: await prisma.asignacionRol.findUnique({
      where: { id: entidad_id },
      select: {
        tipo: true,
        desde: true,
        hasta: true,
        revocada_en: true,
        motivo_revocacion: true,
      },
    }),
  }),
  // contenido: si tuvo reportes (en cualquier estado). Sin reportes, el
  // detalle de reportes responde 404: la pantalla no debe pedirlo
  contenido: async ({ entidad_tipo, entidad_id }) => ({
    tiene_reportes:
      (await prisma.reporte.count({
        where: { tipo_contenido: entidad_tipo, contenido_id: entidad_id },
      })) > 0,
  }),
};

const CONTEXTO_POR_TIPO = {
  [TIPOS_ACCION_ADMIN.SANCION_APLICADA]: CONTEXTO.sancion,
  [TIPOS_ACCION_ADMIN.SANCION_REVOCADA]: CONTEXTO.sancion,
  [TIPOS_ACCION_ADMIN.CARGO_REVOCADO]: CONTEXTO.cargo,
  [TIPOS_ACCION_ADMIN.REPORTES_CERRADOS]: CONTEXTO.contenido,
  [TIPOS_ACCION_ADMIN.CONTENIDO_ELIMINADO]: CONTEXTO.contenido,
  [TIPOS_ACCION_ADMIN.COMENTARIO_ELIMINADO]: CONTEXTO.contenido,
};

// Una acción con todo su detalle (incluida la copia del contenido eliminado).
async function obtenerAccionAdmin(id) {
  const accion = await prisma.accionAdmin.findUnique({
    where: { id },
    include: {
      admin: { select: AUTOR_PUBLICO_SELECT },
      // rol y anonimización: la pantalla decide si ofrece «Sancionar»
      afectado: {
        select: { ...AUTOR_PUBLICO_SELECT, rol: true, anonimizado_en: true },
      },
    },
  });
  if (!accion) throw new NotFoundError('Registro del historial');

  const carrera_id = accion.detalle?.carrera_id;
  const [carrera, contexto] = await Promise.all([
    carrera_id
      ? prisma.carrera.findUnique({
        where: { id: carrera_id },
        select: { nombre: true },
      })
      : null,
    CONTEXTO_POR_TIPO[accion.tipo]?.(accion) ?? {},
  ]);

  const { anonimizado_en, ...afectado } = accion.afectado ?? {};
  return {
    ...accion,
    afectado: accion.afectado && { ...afectado, anonimizado: !!anonimizado_en },
    carrera_nombre: carrera?.nombre ?? null,
    contexto,
  };
}

export { listarHistorialAdmin, obtenerAccionAdmin, GRUPOS_HISTORIAL };