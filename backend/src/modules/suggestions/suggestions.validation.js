import { z } from 'zod';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import {
  TIPOS_SUGERENCIA,
  ESTADOS_SUGERENCIA,
  MENSAJE_MIN,
  MENSAJE_MAX,
} from './suggestions.constants.js';

const crearSugerenciaSchema = z.object({
  tipo: z.enum(TIPOS_SUGERENCIA, { error: 'Elige un tipo de sugerencia' }),
  mensaje: z
    .string({ error: 'Escribe tu sugerencia' })
    .trim()
    .min(MENSAJE_MIN, `Escribe al menos ${MENSAJE_MIN} caracteres`)
    .max(MENSAJE_MAX, `No puede superar ${MENSAJE_MAX} caracteres`),
});

const listarSugerenciasQuerySchema = paginacionQuerySchema.extend({
  estado: z.enum(ESTADOS_SUGERENCIA).optional(),
  tipo: z.enum(TIPOS_SUGERENCIA).optional(),
});

const cambiarEstadoSchema = z.object({
  estado: z.enum(ESTADOS_SUGERENCIA, { error: 'Estado inválido' }),
});

export {
  crearSugerenciaSchema,
  listarSugerenciasQuerySchema,
  cambiarEstadoSchema,
};
