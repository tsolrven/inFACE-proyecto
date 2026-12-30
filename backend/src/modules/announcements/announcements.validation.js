import { z } from 'zod';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import {
  hashtagsSchema,
  hashtagFiltroSchema,
} from '../../shared/hashtags/hashtags.validation.js';
import { crearMarkdownSchema } from '../../shared/validation/markdown.validation.js';
import { busquedaQuerySchema } from '../../shared/search/busqueda.validation.js';
// ─────────────────────────────────────────────────────────────────────────────
const TITULO_MIN = 3;
const TITULO_MAX = 150;
const CONTENIDO_MAX = 10000; // deben coincidir con frontend/features/announcements/utils/limites.js

const ERROR_MESSAGES = {
  carrera: { invalid: 'La carrera seleccionada no es válida' },
  flair: { invalid: 'El flair seleccionado no es válido' },
  titulo: {
    min: `El título debe tener al menos ${TITULO_MIN} caracteres`,
    max: `El título no puede superar ${TITULO_MAX} caracteres`,
    required: 'El título es requerido',
  },
};
// ─────────────────────────────────────────────────────────────────────────────
const tituloSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? ERROR_MESSAGES.titulo.required : undefined,
  })
  .trim()
  .min(TITULO_MIN, ERROR_MESSAGES.titulo.min)
  .max(TITULO_MAX, ERROR_MESSAGES.titulo.max);

const contenidoSchema = crearMarkdownSchema(CONTENIDO_MAX);

// null = quitar el flair
const flairIdSchema = z
  .string()
  .uuid(ERROR_MESSAGES.flair.invalid)
  .nullable()
  .optional();
// ─────────────────────────────────────────────────────────────────────────────
// La carrera no viaja en el body: es la del usuario (z.object descarta cualquier `carrera_id`).
const crearAnuncioSchema = z.object({
  titulo: tituloSchema,
  contenido: contenidoSchema,
  flair_id: flairIdSchema,
  hashtags: hashtagsSchema,
  // aviso por campana a los usuarios de la carrera (solo al publicar)
  avisar_carrera: z
    .boolean({ error: 'Indica si se avisa a la carrera (true/false)' })
    .default(true),
});
// ─────────────────────────────────────────────────────────────────────────────
// La carrera no se puede cambiar: z.object descarta `carrera_id` en el PATCH.
const actualizarAnuncioSchema = z
  .object({
    titulo: tituloSchema.optional(),
    contenido: contenidoSchema,
    flair_id: flairIdSchema,
    hashtags: hashtagsSchema,
  })
  // sin ningún campo no hay nada que editar (y no debe marcar "editado")
  .refine((datos) => Object.values(datos).some((v) => v !== undefined), {
    message: 'No hay cambios para guardar',
  });
// ─────────────────────────────────────────────────────────────────────────────
const listarAnunciosQuerySchema = paginacionQuerySchema.extend({
  carrera_id: z.string().uuid(ERROR_MESSAGES.carrera.invalid).optional(),
  flair_id: z.string().uuid(ERROR_MESSAGES.flair.invalid).optional(),
  // cargo con que se publicó el anuncio (Anuncio.cargo_autor)
  cargo: z.enum(['cee', 'tutor'], { error: 'Cargo inválido' }).optional(),
  hashtag: hashtagFiltroSchema.optional(),
  busqueda: busquedaQuerySchema,
  orden: z
    .enum(['recientes', 'populares'], { error: 'Orden inválido' })
    .optional(),
  sin_fijado: z.enum(['true'], { error: 'Valor inválido' }).optional(),
});
// ─────────────────────────────────────────────────────────────────────────────
const fijarAnuncioSchema = z.object({
  fijado: z.boolean({ error: 'Indica si el anuncio queda fijado (true/false)' }),
  // último día como destacado (AAAA-MM-DD); null o sin enviar = sin término
  destacado_hasta: z.iso
    .date('La fecha del destacado no es válida')
    .nullable()
    .optional(),
});

const fijadoQuerySchema = z.object({
  carrera_id: z.string().uuid(ERROR_MESSAGES.carrera.invalid).optional(),
  // último día como destacado (AAAA-MM-DD); null o sin enviar = sin término
  destacado_hasta: z.iso
    .date('La fecha del destacado no es válida')
    .nullable()
    .optional(),
});
// ─────────────────────────────────────────────────────────────────────────────
export {
  crearAnuncioSchema,
  actualizarAnuncioSchema,
  listarAnunciosQuerySchema,
  fijarAnuncioSchema,
  fijadoQuerySchema,
};
