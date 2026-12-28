import {
  listarHilos,
  obtenerHilo,
  crearHilo,
  actualizarHilo,
  eliminarHilo,
  aceptarRespuesta,
  desmarcarRespuestaAceptada,
} from './forum.service.js';
import ApiResponse from '../../utils/apiResponse.js';
import { revisarCuarentena } from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
async function listar(req, res, next) {
  try {
    const {
      carrera_id,
      ramo_id,
      hashtag,
      busqueda,
      estado,
      alcance,
      orden,
      pagina,
      limite,
    } = req.query;
    const { hilos, total } = await listarHilos({
      carrera_id: carrera_id ?? req.usuario.carrera_id,
      ramo_id,
      hashtag,
      busqueda,
      estado,
      alcance,
      orden,
      pagina,
      limite,
      usuario_id: req.usuario.id,
      rol: req.usuario.rol,
    });
    return ApiResponse.paginated(res, hilos, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function detalle(req, res, next) {
  try {
    const en_cuarentena = await revisarCuarentena(
      'hilo',
      req.params.id,
      req.usuario,
    );
    const hilo = await obtenerHilo(req.params.id, req.usuario.id);
    return ApiResponse.success(res, { ...hilo, en_cuarentena });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crear(req, res, next) {
  try {
    const hilo = await crearHilo({
      autor_id: req.usuario.id,
      carrera_id: req.usuario.carrera_id,
      rol_base: req.usuario.rol_base,
      ...req.body,
      archivos: req.files ?? [],
    });
    return ApiResponse.created(res, hilo);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizar(req, res, next) {
  try {
    const hilo = await actualizarHilo(
      req.params.id,
      {
        usuario_id: req.usuario.id,
        carrera_id: req.usuario.carrera_id,
        rol_base: req.usuario.rol_base,
      },
      req.body,
    );
    return ApiResponse.success(res, hilo);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminar(req, res, next) {
  try {
    await eliminarHilo(req.params.id, req.usuario.id, req.usuario.rol);
    return ApiResponse.noContent(res);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function aceptar(req, res, next) {
  try {
    const resultado = await aceptarRespuesta(
      req.params.id,
      req.body.comentario_id,
      req.usuario.id,
    );
    return ApiResponse.success(res, resultado);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function desmarcar(req, res, next) {
  try {
    const resultado = await desmarcarRespuestaAceptada(
      req.params.id,
      req.usuario.id,
    );
    return ApiResponse.success(res, resultado);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { listar, detalle, crear, actualizar, eliminar, aceptar, desmarcar };