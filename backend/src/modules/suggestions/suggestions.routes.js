import express from 'express';
import { crear } from './suggestions.controller.js';
import { autenticar } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.js';
import { sugerenciaLimiter } from '../../middlewares/rateLimiter.js';
import { crearSugerenciaSchema } from './suggestions.validation.js';

const router = express.Router();
router.post('/', autenticar, sugerenciaLimiter, validate(crearSugerenciaSchema), crear); // POST /api/sugerencias

export default router;
