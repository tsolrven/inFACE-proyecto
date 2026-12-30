import { z } from 'zod';
import { FILTROS_TIPO_ARCHIVO } from './fileType.helper.js';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import {
  hashtagsSchema,
  hashtagFiltroSchema,
} from '../../shared/hashtags/hashtags.validation.js';
import { crearMarkdownSchema } from '../../shared/validation/markdown.validation.js';
import { busquedaQuerySchema } from '../../shared/search/busqueda.validation.js';
// ─────────────────────────────────────────────────────────────────────────────
const LENGUAJES_SNIPPET = [
  'texto',
  'javascript',
  'typescript',
  'python',
  'java',
  'c',
  'cpp',
  'csharp',
  'html',
  'css',
  'json',
  'sql',
  'php',
  'rust',
  'go',
  'bash',
  'markdown',
];

// Debe coincidir con CATEGORIAS en frontend/features/materials/utils/categorias.js
const CATEGORIAS_MATERIAL = [
  'apuntes',
  'guia',
  'prueba',
  'solucionario',
  'clase',
  'otro',
];
// ─────────────────────────────────────────────────────────────────────────────
const ERROR_MESSAGES = {
  ramo: {
    invalid: 'El ramo seleccionado no es válido',
    required: 'Debes seleccionar un ramo',
  },
  categoria: {
    invalid: 'La categoría seleccionada no es válida',
    required: 'Debes seleccionar una categoría',
  },
  titulo: {
    min: 'El título debe tener al menos 3 caracteres',
    max: 'El título no puede superar 150 caracteres',
    required: 'El título es requerido',
  },
  descripcion: {
    max: 'La descripción no puede superar 2000 caracteres',
  },
  fuente: {
    max: 'La fuente no puede superar 150 caracteres',
  },
  links: {
    invalid:
      'Cada link debe ser una URL válida que empiece con http:// o https://',
    max_cantidad: 'No puedes agregar más de 5 links',
    max_largo: 'Cada link no puede superar 2048 caracteres',
  },
  codigo_snippet: {
    max: 'El snippet no puede superar 20000 caracteres',
  },
  lenguaje_snippet: {
    invalid: 'El lenguaje seleccionado no es válido',
  },
};
// ─────────────────────────────────────────────────────────────────────────────
const tituloSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? ERROR_MESSAGES.titulo.required : undefined,
  })
  .trim()
  .min(3, ERROR_MESSAGES.titulo.min)
  .max(150, ERROR_MESSAGES.titulo.max);

// Markdown: el límite se mide sobre el texto serializado; vacío -> null
const descripcionSchema = crearMarkdownSchema(2000, {
  mensajeMax: ERROR_MESSAGES.descripcion.max,
  preset: 'reducido',
});

// fuente o autor original (opcional); vacía -> null, así al editar se borra
const fuenteSchema = z
  .string()
  .trim()
  .max(150, ERROR_MESSAGES.fuente.max)
  .transform((s) => s || null)
  .optional()
  .nullable();

const linksSchema = z
  .array(
    z
      .string()
      .trim()
      .max(2048, ERROR_MESSAGES.links.max_largo)
      .pipe(
        z.url({
          protocol: /^https?$/,
          error: ERROR_MESSAGES.links.invalid,
        }),
      ),
  )
  .max(5, ERROR_MESSAGES.links.max_cantidad)
  .transform((links) => [...new Set(links)])
  .optional();

// vacío o solo espacios -> null (los modales ya lo bloquean; esto cubre la API
// directa). No se recorta el valor guardado: la indentación es parte del código
const codigoSnippetSchema = z
  .string()
  .max(20000, ERROR_MESSAGES.codigo_snippet.max)
  .transform((s) => (s.trim() === '' ? null : s))
  .optional()
  .nullable();

const lenguajeSnippetSchema = z
  .enum(LENGUAJES_SNIPPET, { error: ERROR_MESSAGES.lenguaje_snippet.invalid })
  .optional()
  .nullable();

// ─────────────────────────────────────────────────────────────────────────────
const crearApunteSchema = z.object({
  ramo_id: z
    .string({
      error: (issue) =>
        issue.input === undefined ? ERROR_MESSAGES.ramo.required : undefined,
    })
    .uuid(ERROR_MESSAGES.ramo.invalid),
  categoria: z.enum(CATEGORIAS_MATERIAL, {
    error: (issue) =>
      issue.input === undefined
        ? ERROR_MESSAGES.categoria.required
        : ERROR_MESSAGES.categoria.invalid,
  }),
  titulo: tituloSchema,
  descripcion: descripcionSchema,
  fuente: fuenteSchema,
  links: linksSchema,
  codigo_snippet: codigoSnippetSchema,
  lenguaje_snippet: lenguajeSnippetSchema,
  hashtags: hashtagsSchema,
});
// ─────────────────────────────────────────────────────────────────────────────
const actualizarApunteSchema = z
  .object({
    ramo_id: z.string().uuid(ERROR_MESSAGES.ramo.invalid).optional(),
    categoria: z
      .enum(CATEGORIAS_MATERIAL, { error: ERROR_MESSAGES.categoria.invalid })
      .optional(),
    titulo: tituloSchema.optional(),
    descripcion: descripcionSchema,
    fuente: fuenteSchema,
    links: linksSchema,
    codigo_snippet: codigoSnippetSchema,
    lenguaje_snippet: lenguajeSnippetSchema,
    hashtags: hashtagsSchema,
  })
  // sin ningún campo no hay nada que editar (y no debe marcar "editado")
  .refine((datos) => Object.values(datos).some((v) => v !== undefined), {
    message: 'No hay cambios para guardar',
  });
// ─────────────────────────────────────────────────────────────────────────────
const listarApuntesQuerySchema = paginacionQuerySchema.extend({
  carrera_id: z.string().uuid('El id de la carrera no es válido').optional(),
  alcance: z
    .enum(['carrera', 'facultad'], { error: 'Alcance inválido' })
    .optional(),
  ramo_id: z.string().uuid('El id del ramo no es válido').optional(),
  categoria: z
    .enum(CATEGORIAS_MATERIAL, { error: ERROR_MESSAGES.categoria.invalid })
    .optional(),
  tipo_archivo: z
    .enum(FILTROS_TIPO_ARCHIVO, { error: 'Tipo de archivo inválido' })
    .optional(),
  hashtag: hashtagFiltroSchema.optional(),
  busqueda: busquedaQuerySchema,
  orden: z
    .enum(['recientes', 'populares'], { error: 'Orden inválido' })
    .optional(),
});
// ─────────────────────────────────────────────────────────────────────────────
export { crearApunteSchema, actualizarApunteSchema, listarApuntesQuerySchema };
