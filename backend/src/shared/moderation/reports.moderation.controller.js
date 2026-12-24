import {
  obtenerRespuestasPredeterminadas,
  listarReportesAgrupados,
  obtenerReportesDeContenido,
  cerrarReportesDeContenido,
  eliminarContenidoDirecto,
  reintentarCorreoReporte,
} from './reports.moderation.service.js';
import {
  descargarArchivoDeEvidencia,
  verArchivoDeEvidencia,
} from './reports.evidence.service.js';
import { enviarDescarga, enviarVista } from '../files/files.controller.js';
import ApiResponse from '../../utils/apiResponse.js';
// ────────────────────────────────────────────────────────────────────────────────────────
function respuestasPredeterminadas(req, res, next) {
  try {
    return ApiResponse.success(res, obtenerRespuestasPredeterminadas());
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarParaModeracion(req, res, next) {
  try {
    const { vista, tipo, solo_cuarentena, sin_decision, pagina, limite } =
      req.query;
    const { items, total } = await listarReportesAgrupados({
      vista,
      tipo,
      soloCuarentena: solo_cuarentena === '1',
      sinDecision: sin_decision === '1',
      pagina,
      limite,
    });
    return ApiResponse.paginated(res, items, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function detalleDeContenido(req, res, next) {
  try {
    const { tipo, id } = req.params;
    const detalle = await obtenerReportesDeContenido(tipo, id);
    return ApiResponse.success(res, detalle);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function cerrarContenido(req, res, next) {
  try {
    const { tipo, id } = req.params;
    const { resultado, respuesta } = req.body;
    const cierre = await cerrarReportesDeContenido({
      tipo_contenido: tipo,
      contenido_id: id,
      resultado,
      respuesta,
      revisor: { id: req.usuario.id, rol: req.usuario.rol },
    });
    return ApiResponse.success(res, cierre);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminarDirecto(req, res, next) {
  try {
    const { tipo, id } = req.params;
    const { clase, motivo, nota } = req.body;
    const resultado = await eliminarContenidoDirecto({
      tipo_contenido: tipo,
      contenido_id: id,
      clase,
      motivo,
      nota,
      revisor: { id: req.usuario.id, rol: req.usuario.rol },
    });
    return ApiResponse.success(res, resultado);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────
async function reintentarCorreo(req, res, next) {
  try {
    const resultado = await reintentarCorreoReporte(req.params.id);
    return ApiResponse.success(res, resultado);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
// Archivos de la publicación tal como estaban al reportarla.
async function verEvidencia(req, res, next) {
  try {
    const { id, archivo_id } = req.params;
    return enviarVista(res, await verArchivoDeEvidencia(id, archivo_id));
  } catch (err) {
    next(err);
  }
}

async function descargarEvidencia(req, res, next) {
  try {
    const { id, archivo_id } = req.params;
    return enviarDescarga(
      res,
      await descargarArchivoDeEvidencia(id, archivo_id),
    );
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  respuestasPredeterminadas,
  listarParaModeracion,
  detalleDeContenido,
  cerrarContenido,
  eliminarDirecto,
  reintentarCorreo,
  verEvidencia,
  descargarEvidencia,
};