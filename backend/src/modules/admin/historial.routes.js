import express from 'express';
import validate from '../../middlewares/validate.js';
import { idParamSchema } from '../../shared/validation/common.schemas.js';
import { listarHistorialQuerySchema } from './historial.validation.js';
import { listar, moderadoras, obtener } from './historial.controller.js';

// Se monta bajo /api/admin/historial. La protección (autenticar + superadmin)
// la pone el router de /api/admin.
const router = express.Router();

router.get('/', validate(listarHistorialQuerySchema, 'query'), listar);
// antes de /:id, para que «moderadoras» no se tome como un id
router.get('/moderadoras', moderadoras);
router.get('/:id', validate(idParamSchema, 'params'), obtener);

export default router;