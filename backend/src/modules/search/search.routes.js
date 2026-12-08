import express from 'express';
import { z } from 'zod';
import { buscar } from './search.controller.js';
import { autenticar } from '../../middlewares/auth.middleware.js';
import validate from '../../middlewares/validate.js';
import { CATEGORIAS } from './search.service.js';
import { BUSQUEDA_MIN, BUSQUEDA_MAX } from '../../shared/search/busqueda.validation.js';

const buscarQuerySchema = z.object({
  q: z
    .string({ error: 'Escribe lo que quieres buscar' })
    .trim()
    .min(BUSQUEDA_MIN, `Escribe al menos ${BUSQUEDA_MIN} caracteres`)
    .max(BUSQUEDA_MAX, `La búsqueda no puede superar ${BUSQUEDA_MAX} caracteres`),
  categoria: z.enum(['todo', ...CATEGORIAS], { error: 'Categoría inválida' }).optional(),
  pagina: z.coerce.number().int().min(1).max(500).optional(),
});

const router = express.Router();
router.get('/', autenticar, validate(buscarQuerySchema, 'query'), buscar); // GET /api/buscar?q=...&categoria=...

export default router;
