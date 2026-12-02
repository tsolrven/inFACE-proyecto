import {
  listarAnuncios,
  obtenerAnuncio,
  crearAnuncio,
  actualizarAnuncio,
  eliminarAnuncio,
  obtenerAnunciosFijados,
  fijarAnuncio,
} from './announcements.service.js';
import ApiResponse from '../../utils/apiResponse.js';
import { revisarCuarentena } from '../../shared/moderation/reportesOcultos.js';
// ────────────────────────────────────────────────────────────────────────────────────────
async function listar(req, res, next) {
  try {
    const {
      carrera_id,
      flair_id,
      cargo,
      hashtag,
      busqueda,
      orden,
      sin_fijado,
      pagina,
      limite,
    } = req.query;
    const { anuncios, total } = await listarAnuncios({
      carrera_id: carrera_id ?? req.usuario.carrera_id,
      flair_id,
      cargo,
      hashtag,
      busqueda,
      orden,
      sin_fijado: sin_fijado === 'true',
      pagina,
      limite,
      usuario_id: req.usuario.id,
    });
    return ApiResponse.paginated(res, anuncios, total, pagina, limite);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function detalle(req, res, next) {
  try {
    const en_cuarentena = await revisarCuarentena(
      'anuncio',
      req.params.id,
      req.usuario,
    );
    const anuncio = await obtenerAnuncio(req.params.id, req.usuario.id);
    return ApiResponse.success(res, { ...anuncio, en_cuarentena });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function crear(req, res, next) {
  try {
    const anuncio = await crearAnuncio({
      usuario: req.usuario,
      ...req.body,
      archivos: req.files ?? [],
    });
    return ApiResponse.created(res, anuncio);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function actualizar(req, res, next) {
  try {
    const anuncio = await actualizarAnuncio(
      req.params.id,
      req.usuario,
      req.body,
    );
    return ApiResponse.success(res, anuncio);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function fijados(req, res, next) {
  try {
    const anuncios = await obtenerAnunciosFijados(
      req.query.carrera_id ?? req.usuario.carrera_id,
      req.usuario.id,
    );
    return ApiResponse.success(res, anuncios);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function fijar(req, res, next) {
  try {
    const anuncio = await fijarAnuncio(
      req.params.id,
      req.usuario,
      req.body.fijado,
    );
    return ApiResponse.success(res, anuncio);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminar(req, res, next) {
  try {
    await eliminarAnuncio(req.params.id, req.usuario);
    return ApiResponse.noContent(res);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { listar, detalle, crear, actualizar, fijados, fijar, eliminar };
