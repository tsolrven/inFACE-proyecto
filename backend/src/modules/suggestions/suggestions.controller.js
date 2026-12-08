import ApiResponse from '../../utils/apiResponse.js';
import {
  crearSugerencia,
  listarSugerencias,
  cambiarEstado,
} from './suggestions.service.js';

async function crear(req, res, next) {
  try {
    const r = await crearSugerencia(req.usuario.id, req.body);
    return ApiResponse.created(res, r);
  } catch (err) {
    next(err);
  }
}

async function listar(req, res, next) {
  try {
    const { items, total } = await listarSugerencias(req.query);
    return ApiResponse.paginated(res, items, total, req.query.pagina, req.query.limite);
  } catch (err) {
    next(err);
  }
}

async function actualizarEstado(req, res, next) {
  try {
    return ApiResponse.success(
      res,
      await cambiarEstado(req.params.id, req.body.estado),
    );
  } catch (err) {
    next(err);
  }
}

export { crear, listar, actualizarEstado };
