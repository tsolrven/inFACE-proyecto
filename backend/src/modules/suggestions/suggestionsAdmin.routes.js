import express from 'express';
import { listar, actualizarEstado } from './suggestions.controller.js';
import validate from '../../middlewares/validate.js';
import { idParamSchema } from '../../shared/validation/common.schemas.js';
import {
  listarSugerenciasQuerySchema,
  cambiarEstadoSchema,
} from './suggestions.validation.js';

// Se monta bajo /api/admin/sugerencias. La protección (autenticar + superadmin)
// la pone el router de /api/admin.
const router = express.Router();
router.get('/', validate(listarSugerenciasQuerySchema, 'query'), listar);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(cambiarEstadoSchema),
  actualizarEstado,
);

export default router;
