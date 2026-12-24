import { prisma } from '../../config/configDb.js';
import { NotFoundError } from '../../errors/appError.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';
import { TIPOS_ACCION_ADMIN } from '../../shared/moderation/adminActions.js';
import { CORREO_CON_PROBLEMA } from '../../shared/moderation/reports.constants.js';
import { obtenerSancion } from '../../shared/moderation/sanctions.service.js';

// La copia del contenido eliminado puede ser larga: no va en el listado.
const sinCopia = ({ copia: _omitida, ...resto }) => resto;

// Grupos de filtro del Historial. La ficha del usuario usa «eliminaciones».
const T = TIPOS_ACCION_ADMIN;
const GRUPOS_HISTORIAL = Object.freeze({
  reportes: [T.REPORTES_CERRADOS],
  eliminaciones: [T.CONTENIDO_ELIMINADO, T.COMENTARIO_ELIMINADO],
  solicitudes: [T.SOLICITUD_APROBADA, T.SOLICITUD_RECHAZADA],
  cargos: [T.CARGO_REVOCADO],
  sanciones: [T.SANCION_APLICADA, T.SANCION_REVOCADA],
  flairs: [T.FLAIR_ELIMINADO],
});

// Filtros sobre el detalle (JSON). Las eliminaciones anteriores a que se
// guardaran origen y clase no aparecen con estos filtros, solo sin ellos.
const filtroDetalle = (campo, valor) => ({
  detalle: { path: [campo], equals: valor },
});

// Correos a quienes reportaron que no se confirmaron, por acción: las que
// cerraron reportes guardan sus ids en detalle.reportes. Una consulta para
// toda la página. Mismo criterio que la cola de Reportes.
async function contarCorreosSinConfirmar(items) {
  const ids = items.flatMap((a) => a.detalle?.reportes ?? []);
  if (ids.length === 0) return new Map();
  const conProblema = await prisma.reporte.findMany({
    where: { id: { in: ids }, notificacion_estado: { in: CORREO_CON_PROBLEMA } },
    select: { id: true },
  });
  const malos = new Set(conProblema.map((r) => r.id));
  return new Map(
    items.map((a) => [
      a.id,
      (a.detalle?.reportes ?? []).filter((id) => malos.has(id)).length,
    ]),
  );
}

// Instante en que empieza un día (AAAA-MM-DD) en hora de Chile. El desfase
// cambia con el horario de verano: se calcula para ese día.
function inicioDiaChile(fecha) {
  const utc = new Date(`${fecha}T00:00:00Z`);
  const enZona = (zona) =>
    new Date(utc.toLocaleString('en-US', { timeZone: zona })).getTime();
  return new Date(utc.getTime() + enZona('UTC') - enZona('America/Santiago'));
}

function diaSiguiente(fecha) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Acciones administrativas, de la más reciente a la más antigua. Solo lo ven
// los superadmins (el router de /api/admin ya lo exige).
//   grupo:     varios tipos a la vez (GRUPOS_HISTORIAL)
//   afectado:  solo las acciones sobre esa persona
//   contenido: tipo de contenido (apunte, hilo, comentario…)
//   origen:    reportes | directa (eliminaciones)
//   clase:     normas | limpieza (eliminaciones)
//   admin:     quién tomó la decisión
//   desde, hasta: días completos en hora de Chile (AAAA-MM-DD), incluidos
async function listarHistorialAdmin({
  tipo,
  grupo,
  afectado,
  contenido,
  origen,
  clase,
  admin,
  desde,
  hasta,
  pagina,
  limite,
}) {
  const where = {
    ...(tipo && { tipo }),
    ...(grupo && { tipo: { in: GRUPOS_HISTORIAL[grupo] } }),
    ...(afectado && { afectado_id: afectado }),
    ...(contenido && { entidad_tipo: contenido }),
    ...(admin && { admin_id: admin }),
    ...((desde || hasta) && {
      creado_en: {
        ...(desde && { gte: inicioDiaChile(desde) }),
        ...(hasta && { lt: inicioDiaChile(diaSiguiente(hasta)) }),
      },
    }),
    AND: [
      ...(origen ? [filtroDetalle('origen', origen)] : []),
      ...(clase ? [filtroDetalle('clase', clase)] : []),
    ],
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
  const correos = await contarCorreosSinConfirmar(items);

  return {
    items: items.map((a) => ({
      ...a,
      correos_sin_confirmar: correos.get(a.id) ?? 0,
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

// Quienes han tomado decisiones (filtro «Moderadora» del Historial). Sale de
// las acciones, no del rol actual: incluye a quien ya dejó de moderar.
async function listarModeradoras() {
  const grupos = await prisma.accionAdmin.groupBy({ by: ['admin_id'] });
  return prisma.usuario.findMany({
    where: { id: { in: grupos.map((g) => g.admin_id) } },
    select: AUTOR_PUBLICO_SELECT,
  });
}

export {
  listarHistorialAdmin,
  obtenerAccionAdmin,
  listarModeradoras,
  GRUPOS_HISTORIAL,
};