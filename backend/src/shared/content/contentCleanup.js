import {
  cerrarReportesPorEliminacion,
  exigirReportesPendientes,
} from '../moderation/reports.closure.js';
import {
  registrarAccionAdmin,
  TIPOS_ACCION_ADMIN,
} from '../moderation/adminActions.js';
import {
  bloquearContenido,
  obtenerPreviewsContenido,
  obtenerPropietarioContenido,
} from './contentRegistry.js';
import { copiarContenido } from './copiaContenido.js';
import { recortar } from './extracto.js';
import { avisarEliminacionAlAutor } from '../moderation/moderation.notices.js';
import {
  detalleEliminacion,
  esLimpieza,
  exigirContexto,
  vieneDeReportes,
} from '../moderation/eliminacion.js';
import { borrarAvisosDeComentarios } from '../notifications/notificarComentario.js';

// Borra los votos y guardados que "cuelgan" de un contenido en tablas
// polimórficas (sin FK). Los reportes NO se borran: se cierran con
// cerrarReportesPorEliminacion para conservar el historial de moderación.
// Recibe `tx` para ejecutarse dentro de la misma transacción que el borrado.
async function eliminarInteracciones(tx, tipo_contenido, ids) {
  if (ids.length === 0) return;

  const where = { tipo_contenido, contenido_id: { in: ids } };

  await tx.voto.deleteMany({ where });
  await tx.guardado.deleteMany({ where });
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Borra todo lo que cuelga de un contenido (comentarios, archivos y las
// interacciones de ambos) y cierra sus reportes. Debe llamarse DENTRO de una
// transacción.
// NO borra la fila del contenido en sí (apunte, hilo, anuncio): eso lo hace
// cada módulo, porque cada uno tiene su propio modelo. Tampoco debe borrarse
// antes de llamar aquí: el snapshot de los reportes lee esa fila.
//
// `por_moderacion`: true si elimina el staff, false si elimina el autor.
// Devuelve los archivos para borrarlos del disco DESPUÉS del commit, y los
// reportes cuyo correo hay que enviar también después del commit.
async function eliminarContenido(
  tx,
  tipo_contenido,
  id,
  {
    por_moderacion,
    por_arrastre = false,
    revisor_id = null,
    respuesta = null,
  },
) {
  // Bloquea el contenido ANTES de leer sus reportes: un reporte que llega a la
  // vez espera a que este borrado termine (y luego recibe 404), o este borrado
  // lo espera y lo cierra. Así ningún reporte queda pendiente sobre algo borrado.
  await bloquearContenido(tipo_contenido, id, tx);

  // Desde la pantalla de reportes: si otro moderador ya cerró los reportes
  // mientras tanto, no se borra. La eliminación directa no los necesita.
  if (vieneDeReportes(respuesta)) {
    await exigirReportesPendientes(tx, tipo_contenido, id);
  }

  // Sus comentarios también se bloquean, por el mismo motivo: un reporte sobre
  // uno de ellos espera, o este borrado lo ve y lo cierra por arrastre.
  const [comentarios, archivos] = await Promise.all([
    tx.$queryRaw`
      SELECT id FROM comentarios
      WHERE tipo_contenido = ${tipo_contenido} AND contenido_id = ${id}
      FOR UPDATE`,
    tx.archivo.findMany({ where: { tipo_contenido, contenido_id: id } }),
  ]);
  const idsComentarios = comentarios.map((c) => c.id);

  // imágenes de esos comentarios: tabla polimórfica sin FK, no caen solas
  const imagenesComentarios =
    idsComentarios.length > 0
      ? await tx.archivo.findMany({
        where: {
          tipo_contenido: 'comentario',
          contenido_id: { in: idsComentarios },
        },
      })
      : [];

  // Un moderador que elimina SU PROPIO contenido es el autor, no moderación.
  // Solo la moderación sobre contenido ajeno queda en el registro de acciones.
  let autor_id = null;
  let comoModeracion = false;
  if (por_moderacion && revisor_id) {
    autor_id = await obtenerPropietarioContenido(tipo_contenido, id, tx);
    comoModeracion = autor_id !== revisor_id;
    if (comoModeracion) exigirContexto(respuesta);
  }

  // reportes del contenido: lo que decida la moderación o el autor
  const { reportes_a_notificar } = await cerrarReportesPorEliminacion(tx, {
    tipo_contenido,
    ids: [id],
    por_moderacion: comoModeracion,
    por_arrastre,
    revisor_id,
    respuesta,
  });
  // después de cerrar los reportes: la acción guarda cuáles cerró
  if (comoModeracion) {
    const previews = await obtenerPreviewsContenido(tipo_contenido, [id], tx);
    const copiado = await copiarContenido(tipo_contenido, id, tx);
    await registrarAccionAdmin(tx, {
      admin_id: revisor_id,
      tipo: TIPOS_ACCION_ADMIN.CONTENIDO_ELIMINADO,
      entidad_tipo: tipo_contenido,
      entidad_id: id,
      afectado_id: autor_id,
      detalle: {
        titulo: recortar(previews.get(id) ?? '', 280).texto,
        comentarios: idsComentarios.length,
        ...detalleEliminacion(respuesta, {
          reportes: reportes_a_notificar,
          copia: copiado?.copia ?? null,
        }),
      },
    });
    // aviso por campana al autor (misma transacción que el borrado)
    await avisarEliminacionAlAutor(tx, {
      autor_id,
      tipo_contenido,
      texto: previews.get(id),
      por_limpieza: esLimpieza(respuesta),
    });
  }
  // reportes de sus comentarios: caen por arrastre, nadie los revisó (sin correo)
  await cerrarReportesPorEliminacion(tx, {
    tipo_contenido: 'comentario',
    ids: idsComentarios,
    por_moderacion: false,
    por_arrastre: true,
  });

  await eliminarInteracciones(tx, 'comentario', idsComentarios);
  await eliminarInteracciones(tx, tipo_contenido, [id]);

  await tx.comentario.deleteMany({
    where: { tipo_contenido, contenido_id: id },
  });
  await borrarAvisosDeComentarios(tx, idsComentarios);
  await tx.archivo.deleteMany({ where: { tipo_contenido, contenido_id: id } });
  if (imagenesComentarios.length > 0) {
    await tx.archivo.deleteMany({
      where: { id: { in: imagenesComentarios.map((a) => a.id) } },
    });
  }

  // cada módulo ya borra `archivos` del disco después del commit: con las
  // imágenes de los comentarios incluidas, ningún módulo necesita cambios
  return {
    archivos: [...archivos, ...imagenesComentarios],
    reportes_a_notificar,
  };
}

export { eliminarInteracciones, eliminarContenido };