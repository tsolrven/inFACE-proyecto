import { z } from 'zod';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import { TIPOS_ACCION_ADMIN } from '../../shared/moderation/adminActions.js';
import { GRUPOS_HISTORIAL } from './historial.service.js';

const listarHistorialQuerySchema = paginacionQuerySchema.extend({
  tipo: z
    .enum(Object.values(TIPOS_ACCION_ADMIN), {
      error: 'El tipo de acción no es válido',
    })
    .optional(),
  // varios tipos a la vez (p. ej. «eliminaciones»: contenido y comentarios)
  grupo: z
    .enum(Object.keys(GRUPOS_HISTORIAL), {
      error: 'El grupo de acciones no es válido',
    })
    .optional(),
  // solo las acciones sobre esta persona (la ficha del usuario)
  afectado: z.string().uuid('El id del usuario no es válido').optional(),
});

export { listarHistorialQuerySchema };