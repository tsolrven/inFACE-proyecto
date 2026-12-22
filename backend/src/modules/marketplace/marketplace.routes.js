import express from 'express';
import {
  listar,
  detalle,
  crear,
  actualizar,
  eliminar,
} from './marketplace.controller.js';
import { autenticar } from '../../middlewares/auth.middleware.js';
import { exigirSinRestriccion } from '../../middlewares/restriction.middleware.js';
import validate from '../../middlewares/validate.js';
import {
  crearProductoSchema,
  actualizarProductoSchema,
  listarProductosQuerySchema,
} from './marketplace.validation.js';
import { idParamSchema } from '../../shared/validation/common.schemas.js';
import { publicacionLimiter } from '../../middlewares/rateLimiter.js';
import { upload, subirVariosPara } from '../../shared/files/multer.helper.js';
import { validarContenidoReal } from '../../shared/files/fileSignature.helper.js';
import {
  limpiarArchivosSiFalla,
  parsearDatosMultipart,
} from '../../shared/files/multipart.helper.js';
import { obtenerConfigAdjuntos } from '../../shared/content/contentRegistry.js';
import './marketplace.notifications.js';
// ────────────────────────────────────────────────────────────────────────────────────────
const router = express.Router();

const MAX_ARCHIVOS = obtenerConfigAdjuntos('producto').max;
// mismo límite por foto que muestra el frontend (FOTO_MAX_MB)
const FOTO_MAX_BYTES = 10 * 1024 * 1024;

const comoProducto = (req, _res, next) => {
  req.tipoContenido = 'producto';
  next();
};
// ────────────────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  autenticar,
  validate(listarProductosQuerySchema, 'query'),
  listar,
);
router.get('/:id', autenticar, validate(idParamSchema, 'params'), detalle);
router.post(
  '/',
  autenticar,
  exigirSinRestriccion,
  publicacionLimiter,
  comoProducto,
  limpiarArchivosSiFalla,
  subirVariosPara('archivos', MAX_ARCHIVOS, FOTO_MAX_BYTES),
  validarContenidoReal,
  parsearDatosMultipart,
  validate(crearProductoSchema),
  crear,
);
router.patch(
  '/:id',
  autenticar,
  exigirSinRestriccion,
  validate(idParamSchema, 'params'),
  validate(actualizarProductoSchema),
  actualizar,
);
router.delete('/:id', autenticar, validate(idParamSchema, 'params'), eliminar);

export default router;