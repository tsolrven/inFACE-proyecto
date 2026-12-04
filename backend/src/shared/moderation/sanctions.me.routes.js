import express from 'express';
import { autenticar } from '../../middlewares/auth.middleware.js';
import { miRestriccion } from './sanctions.controller.js';

// Lado de quien recibe sanciones (las de administración están en
// sanctions.routes.js, bajo /api/admin/usuarios). El frontend la usa para
// bloquear de antemano los botones de crear y editar (useRestriccion).
const router = express.Router();

router.get('/me', autenticar, miRestriccion); // GET /api/sanciones/me

export default router;