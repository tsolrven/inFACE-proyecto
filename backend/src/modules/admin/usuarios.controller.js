import ApiResponse from '../../utils/apiResponse.js';
import {
  listarUsuarios,
  obtenerFichaUsuario,
  listarReportesDeUsuario,
} from './usuarios.service.js';
// ────────────────────────────────────────────────────────────────────────────────────────
async function listar(req, res, next) {
  try {
    const { q, filtro, pagina, limite } = req.query;
    const { usuarios, total } = await listarUsuarios({
      q,
      filtro,
      pagina,
      limite,
    });
    return ApiResponse.paginated(res, usuarios, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtenerFicha(req, res, next) {
  try {
    const ficha = await obtenerFichaUsuario(req.params.id);
    return ApiResponse.success(res, ficha);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function listarReportes(req, res, next) {
  try {
    const resultado = await listarReportesDeUsuario(
      req.params.id,
      req.query.lista,
    );
    return ApiResponse.success(res, resultado);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { listar, obtenerFicha, listarReportes };