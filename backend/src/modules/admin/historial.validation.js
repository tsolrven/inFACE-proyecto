import { z } from 'zod';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import { TIPOS_ACCION_ADMIN } from '../../shared/moderation/adminActions.js';
import {
  CLASES_ELIMINACION,
  ORIGENES_MODERACION,
} from '../../shared/moderation/reports.constants.js';
import { tiposContenidoValidos } from '../../shared/content/contentRegistry.js';
import { GRUPOS_HISTORIAL } from './historial.service.js';

// AAAA-MM-DD (lo que entrega <input type='date'>)
const fechaDia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida')
  .refine(
    (f) => !Number.isNaN(Date.parse(`${f}T00:00:00Z`)),
    'La fecha no es válida',
  );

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
  contenido: z
    .string()
    .refine(
      (tipo) => tiposContenidoValidos().includes(tipo),
      'Tipo de contenido inválido',
    )
    .optional(),
  origen: z
    .enum(Object.values(ORIGENES_MODERACION), { error: 'Origen inválido' })
    .optional(),
  clase: z
    .enum(Object.values(CLASES_ELIMINACION), { error: 'Clase inválida' })
    .optional(),
  // quién tomó la decisión
  admin: z.string().uuid('El id de la moderadora no es válido').optional(),
  // días completos en hora de Chile, ambos incluidos
  desde: fechaDia.optional(),
  hasta: fechaDia.optional(),
}).refine((q) => !q.desde || !q.hasta || q.desde <= q.hasta, {
  message: 'La fecha «desde» no puede ser posterior a «hasta»',
  path: ['hasta'],
});

export { listarHistorialQuerySchema };