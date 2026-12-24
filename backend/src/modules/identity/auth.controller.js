import {
  registrar,
  iniciarSesion,
  refrescarToken,
  cerrarSesion,
  obtenerUsuarioActual,
  aceptarTerminos,
} from './auth.service.js';
import ApiResponse from '../../utils/apiResponse.js';
import { solicitarCodigo } from './verificacionCorreo.service.js';
// ────────────────────────────────────────────────────────────────────────────────────────
/*
  La opción "secure" depende de si la conexión utiliza HTTPS, no del
  entorno de ejecución. Si se activa con HTTP, el navegador no enviará
  la cookie y la sesión no funcionará correctamente.

  Mantener COOKIE_SECURE=false mientras se use HTTP y cambiarlo a true
  cuando el frontend y la API estén funcionando con HTTPS.
*/
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.COOKIE_SECURE === 'true',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
// ────────────────────────────────────────────────────────────────────────────────────────
async function register(req, res, next) {
  try {
    const usuario = await registrar(req.body);
    return ApiResponse.created(res, usuario);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function login(req, res, next) {
  try {
    const { accessToken, refreshToken, usuario } = await iniciarSesion(
      req.body,
    );
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTS);
    return ApiResponse.success(res, { accessToken, usuario });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    const { accessToken } = await refrescarToken(token);
    return ApiResponse.success(res, { accessToken });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function logout(req, res, next) {
  try {
    await cerrarSesion(req.cookies?.refreshToken);

    const { maxAge, ...opcionesLimpieza } = REFRESH_COOKIE_OPTS;
    res.clearCookie('refreshToken', opcionesLimpieza);
    return ApiResponse.success(res, { mensaje: 'Sesión cerrada' });
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function me(req, res, next) {
  try {
    const usuario = await obtenerUsuarioActual(req.usuario.id);
    return ApiResponse.success(res, usuario);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function aceptarTerminosController(req, res, next) {
  try {
    const usuario = await aceptarTerminos(
      req.usuario.id,
      req.body.acepta_investigacion,
    );
    return ApiResponse.success(res, usuario);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function solicitarVerificacion(req, res, next) {
  try {
    const data = await solicitarCodigo(req.body.correo);
    return ApiResponse.success(res, data);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export {
  register,
  login,
  refresh,
  logout,
  me,
  aceptarTerminosController,
  solicitarVerificacion,
};
