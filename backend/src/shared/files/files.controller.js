import fs from 'fs';
import {
  subirArchivo,
  eliminarArchivo,
  descargarArchivo,
} from './files.service.js';
import ApiResponse from '../../utils/apiResponse.js';
import { BadRequestError } from '../../errors/appError.js';
import { obtenerImagenParaVer } from './files.service.js';
// ────────────────────────────────────────────────────────────────────────────────────────
// Envío de un archivo ya autorizado. También los usa la evidencia de reportes.
function enviarDescarga(res, { rutaFisica, nombre_archivo, tipo_mime }) {
  if (tipo_mime) res.type(tipo_mime);
  return res.download(rutaFisica, nombre_archivo);
}

function enviarVista(res, { rutaFisica, tipo_mime }) {
  res.type(tipo_mime);
  res.set('Cache-Control', 'private, max-age=3600');
  // dotfiles: 'allow' evita un 404 si alguna carpeta de la ruta empieza con "."
  return res.sendFile(rutaFisica, { dotfiles: 'allow' });
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function subir(req, res, next) {
  try {
    if (!req.file) {
      return next(new BadRequestError('No se envió ningún archivo'));
    }
    const archivo = await subirArchivo({
      tipo_contenido: req.params.tipo,
      contenido_id: req.params.id,
      file: req.file,
      usuario: req.usuario,
    });
    return ApiResponse.created(res, archivo);
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function eliminar(req, res, next) {
  try {
    await eliminarArchivo(req.params.id, req.usuario);
    return ApiResponse.noContent(res);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function descargar(req, res, next) {
  try {
    const archivo = await descargarArchivo(req.params.id, req.usuario);
    return enviarDescarga(res, archivo);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
async function ver(req, res, next) {
  try {
    const archivo = await obtenerImagenParaVer(req.params.id, req.usuario);
    return enviarVista(res, archivo);
  } catch (err) {
    next(err);
  }
}
// ────────────────────────────────────────────────────────────────────────────────────────
export { subir, eliminar, descargar, ver, enviarDescarga, enviarVista };
