import { z } from 'zod';
import { TIPOS_CARGO } from '../../shared/auth/cargos.js';
import {
  MENSAJE_MIN,
  MENSAJE_MAX,
  CARGO_CEE_MIN,
  CARGO_CEE_MAX,
} from './solicitudes.constants.js';

const baseSchema = z.object({
  carrera_id: z
    .string({ error: 'La carrera es requerida' })
    .uuid('La carrera seleccionada no es válida'),
  mensaje: z
    .string({ error: 'El mensaje es requerido' })
    .trim()
    .min(
      MENSAJE_MIN,
      `El mensaje debe tener al menos ${MENSAJE_MIN} caracteres`,
    )
    .max(MENSAJE_MAX, `El mensaje no puede superar ${MENSAJE_MAX} caracteres`),
});

// el cargo dentro del CEE es obligatorio en una solicitud de CEE; en una de
// tutor no existe (si llega, zod lo descarta)
const crearSolicitudSchema = z.discriminatedUnion(
  'tipo',
  [
    baseSchema.extend({
      tipo: z.literal(TIPOS_CARGO.CEE),
      cargo_cee: z
        .string({ error: 'Indica tu cargo en el CEE' })
        .trim()
        .min(
          CARGO_CEE_MIN,
          `El cargo en el CEE debe tener al menos ${CARGO_CEE_MIN} caracteres`,
        )
        .max(
          CARGO_CEE_MAX,
          `El cargo en el CEE no puede superar ${CARGO_CEE_MAX} caracteres`,
        ),
    }),
    baseSchema.extend({ tipo: z.literal(TIPOS_CARGO.TUTOR) }),
  ],
  { error: 'El tipo de cargo no es válido' },
);

export { crearSolicitudSchema };
