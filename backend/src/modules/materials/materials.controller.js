import {
  listarApuntes,
  obtenerApunte,
  crearApunte,
  actualizarApunte,
  eliminarApunte,
} from './materials.service.js';
import ApiResponse from '../../utils/apiResponse.js';
import { revisarCuarentena } from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
async function listar(req, res, next) {
  try {
    const {
      carrera_id,
      ramo_id,
      categoria,
      tipo_archivo,
      hashtag,
      busqueda,
      alcance,
      orden,
      pagina,
      limite,
    } = req.query;
    const { apuntes, total } = await listarApuntes({
      carrera_id: carrera_id ?? req.usuario.carrera_id,
      ramo_id,
      categoria,
      tipo_archivo,
      hashtag,
      busqueda,
      alcance,
      orden,
      pagina,
      limite,
      usuario_id: req.usuario.id,
      rol: req.usuario.rol,
    });
    return ApiResponse.paginated(res, apuntes, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function detalle(req, res, next) {
  try {
    const en_cuarentena = await revisarCuarentena(
      'apunte',
      req.params.id,
      req.usuario,
    );
    const apunte = await obtenerApunte(req.params.id, req.usuario.id);
    return ApiResponse.success(res, { ...apunte, en_cuarentena });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crear(req, res, next) {
  try {
    const apunte = await crearApunte({
      autor_id: req.usuario.id,
      carrera_id: req.usuario.carrera_id,
      rol_base: req.usuario.rol_base,
      ...req.body,
      archivos: req.files ?? [],
    });
    return ApiResponse.created(res, apunte);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizar(req, res, next) {
  try {
    const apunte = await actualizarApunte(
      req.params.id,
      {
        usuario_id: req.usuario.id,
        carrera_id: req.usuario.carrera_id,
        rol_base: req.usuario.rol_base,
      },
      req.body,
    );
    return ApiResponse.success(res, apunte);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminar(req, res, next) {
  try {
    await eliminarApunte(req.params.id, req.usuario.id, req.usuario.rol);
    return ApiResponse.noContent(res);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { listar, detalle, crear, actualizar, eliminar };