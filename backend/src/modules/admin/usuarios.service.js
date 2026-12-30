import { Prisma } from '@prisma/client';
import { prisma } from '../../config/configDb.js';
import { NotFoundError } from '../../errors/appError.js';
import { filtroCargoVigente, hoyEnChile } from '../../shared/auth/cargos.js';
import { rolBase } from '../../shared/auth/permissions.js';
import { ORDEN_CARRERAS_USUARIO } from '../../shared/auth/carreraPrincipal.js';
import { AUTOR_PUBLICO_SELECT } from '../../shared/content/selects.js';
import {
  CLASES_ELIMINACION,
  ESTADOS_REPORTE,
} from '../../shared/moderation/reports.constants.js';
import { GRUPOS_HISTORIAL } from './historial.service.js';
import { obtenerVistasContenido } from '../../shared/content/contentRegistry.js';
import { recortar } from '../../shared/content/extracto.js';
import {
  condicionTexto,
  sinTildes,
} from '../../shared/search/busqueda.helper.js';
import { TIPOS_CON_EFECTO } from '../../shared/moderation/sanctions.constants.js';
import { filtroVigente } from '../../shared/moderation/sanctions.service.js';
import { idsDeFiltro } from './usuariosFiltros.service.js';

// Tope de cada lista de reportes de la ficha. Se pide uno más para saber si
// hay otros.
const LIMITE_LISTA_FICHA = 20;
const EXTRACTO_MAX = 280;

const extracto = (texto) => recortar(texto ?? '', EXTRACTO_MAX).texto;

// Sin contraseña. Aquí el correo se lee SOLO para calcular el rol base del
// superadmin (rolBase); darFormato no lo devuelve.
const RESUMEN_SELECT = {
  id: true,
  rol: true,
  correo: true,
  esta_activo: true,
  eliminacion_programada_en: true,
  anonimizado_en: true,
  perfil: { select: { nombre_usuario: true, nombre_completo: true } },
  usuario_carrera: {
    orderBy: ORDEN_CARRERAS_USUARIO,
    select: { carrera: { select: { id: true, nombre: true } } },
  },
};

function estadoDeCuenta(u) {
  if (u.anonimizado_en) return 'anonimizada';
  if (u.eliminacion_programada_en) return 'eliminacion_programada';
  if (!u.esta_activo) return 'inactiva';
  return 'activa';
}

function darFormato(u) {
  return {
    id: u.id,
    rol: u.rol,
    rol_base: rolBase(u), // estudiante | docente (también del superadmin)
    nombre_usuario: u.perfil?.nombre_usuario ?? null,
    nombre_completo: u.perfil?.nombre_completo ?? null,
    carreras: u.usuario_carrera.map((uc) => uc.carrera),
    estado_cuenta: estadoDeCuenta(u),
    eliminacion_programada_en: u.eliminacion_programada_en,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Lista de usuarios por orden alfabético de nombre completo (sin él, por nombre
// de usuario). `filtro`: ver usuariosFiltros.service.js. Sin búsqueda no
// incluye las cuentas anonimizadas; buscando por texto sí, para encontrarlas.
//
// `q` busca por nombre de usuario, nombre completo o correo, sin mayúsculas ni
// tildes y conservando la ñ (mismas reglas que la búsqueda de los módulos). Del
// correo se compara solo lo que va antes del @ (todos comparten el dominio:
// «alumnos» traería a casi todos); si `q` lleva @, el correo completo. El
// correo no se devuelve: solo sirve para encontrar la cuenta.
//
// Primero los ids en SQL (Prisma no sabe ignorar tildes ni ordenar así) y luego
// los datos de cada uno, conservando el orden.
async function listarUsuarios({ q, filtro, pagina, limite }) {
  const condiciones = [];
  if (q) {
    const correo = q.includes('@') ? 'b.correo' : 'b.correo_local';
    condiciones.push(
      condicionTexto(['b.nombre_usuario', 'b.nombre_completo', correo], q),
    );
  } else {
    condiciones.push(Prisma.sql`b.anonimizado_en IS NULL`);
  }
  if (filtro) {
    const ids = await idsDeFiltro(filtro);
    if (ids.length === 0) return { usuarios: [], total: 0 };
    condiciones.push(Prisma.sql`b.id IN (${Prisma.join(ids)})`);
  }

  const orden = sinTildes(
    Prisma.raw(
      "COALESCE(NULLIF(trim(b.nombre_completo), ''), b.nombre_usuario)",
    ),
  );
  const filas = await prisma.$queryRaw`
    SELECT b.id, (count(*) OVER ())::int AS total
    FROM (
      SELECT u.id, u.anonimizado_en, u.correo,
        split_part(u.correo, '@', 1) AS correo_local,
        p.nombre_usuario, p.nombre_completo
      FROM "usuarios" u
      JOIN "perfiles" p ON p.usuario_id = u.id
    ) b
    WHERE ${Prisma.join(condiciones, ' AND ')}
    ORDER BY ${orden} ASC, b.id ASC
    LIMIT ${limite} OFFSET ${(pagina - 1) * limite}`;
  if (filas.length === 0) return { usuarios: [], total: 0 };

  const ids = filas.map((f) => f.id);
  const [usuarios, pendientes] = await Promise.all([
    prisma.usuario.findMany({
      where: { id: { in: ids } },
      select: selectDeLista(),
    }),
    prisma.reporte.groupBy({
      by: ['contenido_autor_id'],
      where: {
        contenido_autor_id: { in: ids },
        estado: ESTADOS_REPORTE.PENDIENTE,
      },
      _count: { _all: true },
    }),
  ]);
  const porId = new Map(usuarios.map((u) => [u.id, u]));
  const reportesDe = new Map(
    pendientes.map((p) => [p.contenido_autor_id, p._count._all]),
  );

  return {
    total: filas[0].total,
    usuarios: ids
      .map((id) => porId.get(id))
      .filter(Boolean)
      .map((u) => ({
        ...darFormato(u),
        cargos: u.cargos_asignados,
        sanciones: u.sanciones_recibidas,
        reportes_pendientes: reportesDe.get(u.id) ?? 0,
      })),
  };
}

// Lo que muestra cada fila: además del resumen, sus cargos vigentes y las
// sanciones con efecto que están en pie.
function selectDeLista() {
  return {
    ...RESUMEN_SELECT,
    cargos_asignados: {
      where: filtroCargoVigente(hoyEnChile()),
      orderBy: { hasta: 'asc' },
      select: {
        id: true,
        tipo: true,
        hasta: true,
        carrera: { select: { codigo: true } },
      },
    },
    sanciones_recibidas: {
      where: { tipo: { in: TIPOS_CON_EFECTO }, ...filtroVigente(new Date()) },
      orderBy: { creado_en: 'desc' },
      select: { id: true, tipo: true, hasta: true },
    },
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Tope de cargos de la ficha (una persona acumula pocos: 1 o 2 por año).
const LIMITE_CARGOS_FICHA = 50;

// Estado de una asignación frente a hoy (fecha de Chile).
function estadoDeCargo(a, hoy) {
  if (a.revocada_en) return 'revocado';
  if (a.hasta < hoy) return 'vencido';
  if (a.desde > hoy) return 'futuro';
  return 'vigente';
}

// Cargos (CEE/tutor) del usuario, el más reciente primero. La ficha es solo
// del superadmin: ve el motivo de la revocación y quién revocó. `revocable`
// indica si tiene sentido mostrar el botón de revocar (vigente o futuro).
async function listarCargosDeUsuario(usuarioId) {
  const hoy = hoyEnChile();
  const filas = await prisma.asignacionRol.findMany({
    where: { usuario_id: usuarioId },
    orderBy: [{ desde: 'desc' }, { id: 'asc' }],
    take: LIMITE_CARGOS_FICHA,
    select: {
      id: true,
      tipo: true,
      desde: true,
      hasta: true,
      revocada_en: true,
      motivo_revocacion: true,
      carrera: { select: { id: true, nombre: true, codigo: true } },
      revocador: { select: AUTOR_PUBLICO_SELECT },
      // el cargo dentro del CEE está en la solicitud que lo originó
      solicitud: { select: { cargo_cee: true } },
    },
  });
  return filas.map(({ revocador, solicitud, ...a }) => {
    const estado = estadoDeCargo(a, hoy);
    return {
      ...a,
      cargo_cee: solicitud?.cargo_cee ?? null,
      estado,
      revocable: estado === 'vigente' || estado === 'futuro',
      revocada_por: revocador
        ? {
          id: revocador.id,
          nombre_usuario: revocador.perfil?.nombre_usuario ?? null,
        }
        : null,
    };
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Lo que la moderación le eliminó, con o sin reportes: sale del Historial,
// igual que la pestaña «Eliminados» (?grupo=eliminaciones&afectado=), así los
// dos números coinciden. Lo que borró el propio autor no deja registro.
// La limpieza (desactualizado, duplicado…) se cuenta aparte: no es una falta.
// Las eliminaciones anteriores a que se guardara la clase cuentan como normas.
async function contarEliminados(usuarioId) {
  return prisma.$queryRaw`
    SELECT
      count(*)::int AS total,
      count(*) FILTER (
        WHERE detalle->>'clase' = ${CLASES_ELIMINACION.LIMPIEZA}
      )::int AS limpieza
    FROM "acciones_admin"
    WHERE afectado_id = ${usuarioId}
      AND tipo IN (${Prisma.join(GRUPOS_HISTORIAL.eliminaciones)})`;
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerFichaUsuario(id) {
  const usuario = await prisma.usuario.findUnique({
    where: { id },
    select: { ...RESUMEN_SELECT, creado_en: true },
  });
  if (!usuario) throw new NotFoundError('Usuario');

  const [
    recibidos,
    recibidosPendientes,
    realizados,
    descartados,
    [eliminados],
  ] = await Promise.all([
    prisma.reporte.count({ where: { contenido_autor_id: id } }),
    prisma.reporte.count({
      where: {
        contenido_autor_id: id,
        estado: ESTADOS_REPORTE.PENDIENTE,
      },
    }),
    prisma.reporte.count({ where: { reportado_por: id } }),
    prisma.reporte.count({
      where: { reportado_por: id, estado: ESTADOS_REPORTE.DESCARTADO },
    }),
    contarEliminados(id),
  ]);

  return {
    ...darFormato(usuario),
    creado_en: usuario.creado_en,
    cargos: await listarCargosDeUsuario(id),
    eliminados,
    reportes: {
      recibidos,
      recibidos_pendientes: recibidosPendientes,
      realizados,
      realizados_descartados: descartados,
    },
  };
}

// ────────────────────────────────────────────────────────────────────────────────────────
// Listas de reportes de la ficha. Nunca se seleccionan `reportador`,
// `reportado_por` (en recibidos) ni `detalle`: la ficha no expone
// quién reportó ni el texto libre que pudo escribir. Esa información queda en
// el detalle individual del reporte.
const WHERE_LISTA = {
  recibidos: (usuarioId) => ({ contenido_autor_id: usuarioId }),
  realizados: (usuarioId) => ({ reportado_por: usuarioId }),
};

// Vistas en vivo, una consulta por tipo de contenido.
async function cargarVistas(pares) {
  const idsPorTipo = {};
  for (const { tipo_contenido, contenido_id } of pares) {
    (idsPorTipo[tipo_contenido] ??= new Set()).add(contenido_id);
  }
  const vistas = {};
  await Promise.all(
    Object.entries(idsPorTipo).map(async ([tipo, ids]) => {
      vistas[tipo] = await obtenerVistasContenido(tipo, [...ids]);
    }),
  );
  return vistas;
}

// Título en vivo si el contenido existe; si no, el del snapshot.
function describirContenido(vistas, tipo, id, snapshot) {
  const vivo = vistas[tipo]?.get(id);
  const existe = !!vivo && !vivo.eliminado;
  const titulo = existe
    ? extracto(vivo.texto)
    : (snapshot?.titulo ?? (vivo?.texto ? extracto(vivo.texto) : null));
  return { contenido_existe: existe, titulo };
}

// Un ítem por reporte: son los reportes que hizo esta persona.
async function listarRealizados(where) {
  const filas = await prisma.reporte.findMany({
    where,
    orderBy: [{ creado_en: 'desc' }, { id: 'asc' }],
    take: LIMITE_LISTA_FICHA + 1,
    select: {
      id: true,
      tipo_contenido: true,
      contenido_id: true,
      motivo: true,
      estado: true,
      eliminado_por: true,
      creado_en: true,
      contenido_snapshot: true,
    },
  });
  const vistas = await cargarVistas(filas);
  return filas.map(({ contenido_snapshot: snapshot, ...r }) => ({
    ...r,
    ...describirContenido(vistas, r.tipo_contenido, r.contenido_id, snapshot),
  }));
}

// Un ítem por contenido (un contenido con 5 reportes aparece una vez).
// `ultimo_en`: fecha del último reporte.
async function listarAgrupados(where, campoOrden = 'creado_en') {
  const grupos = await prisma.reporte.groupBy({
    by: ['tipo_contenido', 'contenido_id'],
    where,
    _max: { [campoOrden]: true },
    orderBy: [{ _max: { [campoOrden]: 'desc' } }, { contenido_id: 'asc' }],
    take: LIMITE_LISTA_FICHA + 1,
  });
  if (grupos.length === 0) return [];

  const reportes = await prisma.reporte.findMany({
    where: {
      ...where,
      OR: grupos.map((g) => ({
        tipo_contenido: g.tipo_contenido,
        contenido_id: g.contenido_id,
      })),
    },
    select: {
      tipo_contenido: true,
      contenido_id: true,
      motivo: true,
      estado: true,
      eliminado_por: true,
      contenido_snapshot: true,
    },
  });
  const vistas = await cargarVistas(grupos);

  return grupos.map((g) => {
    const propios = reportes.filter(
      (r) =>
        r.tipo_contenido === g.tipo_contenido &&
        r.contenido_id === g.contenido_id,
    );
    const motivos = {};
    const estados = {};
    for (const r of propios) {
      motivos[r.motivo] = (motivos[r.motivo] ?? 0) + 1;
      estados[r.estado] = (estados[r.estado] ?? 0) + 1;
    }
    const snapshot = propios.find((r) => r.contenido_snapshot)
      ?.contenido_snapshot;

    return {
      tipo_contenido: g.tipo_contenido,
      contenido_id: g.contenido_id,
      total_reportes: propios.length,
      estados,
      eliminado_por:
        propios.find((r) => r.eliminado_por)?.eliminado_por ?? null,
      motivos: Object.entries(motivos)
        .map(([motivo, cantidad]) => ({ motivo, cantidad }))
        .sort((a, b) => b.cantidad - a.cantidad),
      ultimo_en: g._max[campoOrden],
      ...describirContenido(
        vistas,
        g.tipo_contenido,
        g.contenido_id,
        snapshot,
      ),
    };
  });
}

async function listarReportesDeUsuario(usuarioId, lista) {
  // sin esto, un UUID inexistente devolvería una lista vacía en vez de 404
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true },
  });
  if (!usuario) throw new NotFoundError('Usuario');

  const where = WHERE_LISTA[lista](usuarioId);
  const filas =
    lista === 'realizados'
      ? await listarRealizados(where)
      : await listarAgrupados(where);

  return {
    lista,
    items: filas.slice(0, LIMITE_LISTA_FICHA),
    hay_mas: filas.length > LIMITE_LISTA_FICHA,
    limite: LIMITE_LISTA_FICHA,
  };
}

export {
  listarUsuarios,
  obtenerFichaUsuario,
  listarReportesDeUsuario,
  LIMITE_LISTA_FICHA,
};