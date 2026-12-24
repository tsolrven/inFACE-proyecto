import { prisma } from '../../config/configDb.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../errors/appError.js';
import { ESTADOS_REPORTE, TIPOS_CON_TITULO } from './reports.constants.js';
import { esStaff } from '../auth/permissions.js';
import {
  bloquearContenido,
  entraEnCuarentena,
  verificarContenidoExiste,
  obtenerPropietarioContenido,
  obtenerPreviewsContenido,
  obtenerVistasContenido,
} from '../content/contentRegistry.js';
import { UMBRAL_CUARENTENA } from './reportesOcultos.js';
import { avisarCuarentenaAlAutor } from './moderation.notices.js';
import { armarSnapshot } from './reports.closure.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// El objetivo del acoso no tiene columna propia: va como prefijo dentro de
// Reporte.detalle (así lo lee el panel de moderación). construirDetalle lo
// escribe y separarObjetivo lo lee para «Mis reportes».
const PREFIJO_OBJETIVO = {
  propio: '[Acoso dirigido a: quien reporta]',
  tercero: '[Acoso dirigido a: un tercero]',
};

function construirDetalle({ objetivo, detalle }) {
  const partes = [];
  if (PREFIJO_OBJETIVO[objetivo]) partes.push(PREFIJO_OBJETIVO[objetivo]);
  if (detalle) partes.push(detalle);
  return partes.length ? partes.join(' ') : null;
}

// Solo en reportes de acoso: así, un detalle escrito por la persona que
// empiece con el mismo texto no se confunde con el objetivo.
function separarObjetivo(motivo, detalle) {
  if (motivo === 'acoso' && detalle) {
    for (const [objetivo, prefijo] of Object.entries(PREFIJO_OBJETIVO)) {
      if (detalle.startsWith(prefijo)) {
        const resto = detalle.slice(prefijo.length).trim();
        return { objetivo_acoso: objetivo, detalle: resto || null };
      }
    }
  }
  return { objetivo_acoso: null, detalle: detalle ?? null };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crearReporte({
  usuario_id,
  rol,
  tipo_contenido,
  contenido_id,
  motivo,
  detalle,
  objetivo,
}) {
  // El staff no reporta: si ve algo indebido lo elimina directamente. Además,
  // un reporte propio lo dejaría resolviendo su propia denuncia. El frontend ya
  // oculta "Reportar" al moderador (usePostMenuItems); esto cierra la API.
  // El chequeo de conflicto de interés del cierre se conserva igual: cubre los
  // reportes anteriores a esta regla y los reportes sobre contenido del propio
  // moderador (reports.moderation.service.js).
  if (esStaff(rol)) {
    throw new ForbiddenError(
      'Los moderadores no crean reportes: elimina el contenido directamente si incumple las normas',
    );
  }

  const reporte = await prisma.$transaction(async (tx) => {
    await bloquearContenido(tipo_contenido, contenido_id, tx);
    await verificarContenidoExiste(tipo_contenido, contenido_id, tx);
    const autor_id = await obtenerPropietarioContenido(
      tipo_contenido,
      contenido_id,
      tx,
    );

    if (autor_id === usuario_id) {
      throw new BadRequestError('No puedes reportar tu propio contenido');
    }

    const reporteExistente = await tx.reporte.findFirst({
      where: {
        reportado_por: usuario_id,
        tipo_contenido,
        contenido_id,
      },
      select: { estado: true },
    });

    if (reporteExistente) {
      throw new ConflictError(
        reporteExistente.estado === ESTADOS_REPORTE.PENDIENTE
          ? 'Ya reportaste este contenido, tu reporte está en revisión'
          : 'Ya reportaste este contenido antes y moderación ya revisó ese reporte',
      );
    }

    const creado = await tx.reporte.create({
      data: {
        reportado_por: usuario_id,
        tipo_contenido,
        contenido_id,
        contenido_autor_id: autor_id,
        motivo,
        detalle: construirDetalle({ objetivo, detalle }),
        // cómo está ahora: lo que el autor cambie después no altera la evidencia
        contenido_snapshot: await armarSnapshot(
          tx,
          tipo_contenido,
          contenido_id,
          { conCopia: true },
        ),
      },
    });

    // Con este reporte el contenido llegó justo al umbral: entra en cuarentena
    // y se avisa al autor. Mismo conteo que reportesOcultos.js. Si moderación
    // cierra los reportes y vuelve a llegar al umbral, es una cuarentena nueva
    // y se avisa de nuevo. bloquearContenido (arriba) evita contar dos veces.
    const pendientes = await tx.reporte.findMany({
      where: { tipo_contenido, contenido_id, estado: ESTADOS_REPORTE.PENDIENTE },
      select: { reportado_por: true },
      distinct: ['reportado_por'],
    });
    // Los anuncios no entran en cuarentena: siguen visibles y no hay aviso.
    if (
      entraEnCuarentena(tipo_contenido) &&
      pendientes.length === UMBRAL_CUARENTENA
    ) {
      const previews = await obtenerPreviewsContenido(
        tipo_contenido,
        [contenido_id],
        tx,
      );
      await avisarCuarentenaAlAutor(tx, {
        autor_id,
        tipo_contenido,
        contenido_id,
        texto: previews.get(contenido_id),
      });
    }

    return creado;
  });

  return {
    mensaje: 'Reporte enviado, gracias por avisarnos',
    reporte_id: reporte.id,
  };
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarReportesPropios(usuario_id) {
  const reportes = await prisma.reporte.findMany({
    where: { reportado_por: usuario_id, oculto_por_reportante: false },
    orderBy: { creado_en: 'desc' },
  });

  // agrupa los ids por tipo y pide las vistas previas de cada tipo al registry
  const idsPorTipo = {};
  for (const r of reportes) {
    (idsPorTipo[r.tipo_contenido] ??= []).push(r.contenido_id);
  }

  const previewsPorTipo = {};
  await Promise.all(
    Object.entries(idsPorTipo).map(async ([tipo, ids]) => {
      previewsPorTipo[tipo] = await obtenerVistasContenido(tipo, ids);
    }),
  );

  // comentarios reportados: tipo de la publicación donde están (para mostrar
  // su módulo). Una sola consulta para todos.
  const idsComentarios = idsPorTipo.comentario ?? [];
  const padres = new Map();
  if (idsComentarios.length > 0) {
    const comentarios = await prisma.comentario.findMany({
      where: { id: { in: idsComentarios } },
      select: { id: true, tipo_contenido: true },
    });
    for (const c of comentarios) padres.set(c.id, c);
  }

  return reportes.map((r) => {
    const vista = previewsPorTipo[r.tipo_contenido]?.get(r.contenido_id);
    // "disponible" para quien reportó: existe y no fue eliminado. Un comentario
    // eliminado conserva su fila, pero su texto no debe mostrarse.
    const contenido_existe = !!vista && !vista.eliminado;

    // acoso: el objetivo va aparte y el detalle sin el prefijo
    const { objetivo_acoso, detalle } = separarObjetivo(r.motivo, r.detalle);

    return {
      id: r.id,
      tipo_contenido: r.tipo_contenido,
      motivo: r.motivo,
      detalle,
      objetivo_acoso,
      estado: r.estado,
      nota_resolucion: r.nota_resolucion,
      // quién eliminó el contenido: 'autor', 'moderacion', 'arrastre' o null
      eliminado_por: r.eliminado_por,
      // fecha de cierre (también cuando lo cerró el borrado del autor)
      revisado_en: r.revisado_en,
      creado_en: r.creado_en,
      contenido_existe,
      // eliminado: el título que quedó en el snapshot (solo publicaciones)
      contenido_preview: contenido_existe
        ? vista.texto || null
        : TIPOS_CON_TITULO.has(r.tipo_contenido)
          ? (r.contenido_snapshot?.titulo ?? null)
          : null,
      // solo comentarios: el tipo de la publicación donde están (null en los demás)
      padre_tipo: padres.get(r.contenido_id)?.tipo_contenido ?? null,
    };
  });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// «Quitar de mi lista»: solo marca el reporte; nunca se borra. Únicamente los
// cerrados (un reporte cerrado no vuelve a pendiente, así que no hay carrera).
// Idempotente: repetirlo no falla.
async function ocultarReportePropio({ usuario_id, reporte_id }) {
  const { count } = await prisma.reporte.updateMany({
    where: {
      id: reporte_id,
      reportado_por: usuario_id,
      estado: { not: ESTADOS_REPORTE.PENDIENTE },
    },
    data: { oculto_por_reportante: true },
  });
  if (count > 0) return { mensaje: 'Reporte quitado de tu lista' };

  // no se actualizó nada: o no es suyo / no existe, o sigue pendiente
  const propio = await prisma.reporte.findFirst({
    where: { id: reporte_id, reportado_por: usuario_id },
    select: { id: true },
  });
  if (!propio) throw new NotFoundError('Reporte');
  throw new ConflictError(
    'Solo puedes quitar reportes que ya fueron cerrados',
  );
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { crearReporte, listarReportesPropios, ocultarReportePropio };
