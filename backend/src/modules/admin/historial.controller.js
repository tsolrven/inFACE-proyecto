import ApiResponse from '../../utils/apiResponse.js';
import {
  listarHistorialAdmin,
  listarModeradoras,
  obtenerAccionAdmin,
} from './historial.service.js';
// ────────────────────────────────────────────────────────────────────────────────────────
async function listar(req, res, next) {
  try {
    const {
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
    } = req.query;
    const { items, total } = await listarHistorialAdmin({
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
    });
    return ApiResponse.paginated(res, items, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function moderadoras(req, res, next) {
  try {
    return ApiResponse.success(res, await listarModeradoras());
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function obtener(req, res, next) {
  try {
    const accion = await obtenerAccionAdmin(req.params.id);
    return ApiResponse.success(res, accion);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────
export { listar, moderadoras, obtener };