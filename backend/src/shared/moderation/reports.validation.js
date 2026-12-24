import { z } from 'zod';
import { paginacionQuerySchema } from '../validation/common.schemas.js';
import {
  tiposContenidoValidos,
  tiposReportables,
} from '../content/contentRegistry.js';
import { CLASES_ELIMINACION, MOTIVOS_LIMPIEZA } from './reports.constants.js';
// ─────────────────────────────────────────────────────────────────────────────
const MOTIVOS_REPORTE = [
  'spam',
  'acoso',
  'odio',
  'contenido_inapropiado',
  'plagio',
  'informacion_falsa',
  'fuera_de_lugar',
  'datos_personales',
  'otro',
];

const MOTIVOS_QUE_REQUIEREN_DETALLE = ['otro'];

const MOTIVOS_QUE_REQUIEREN_OBJETIVO = ['acoso'];

const ERROR_MESSAGES = {
  motivo: {
    invalid: 'Motivo de reporte inválido',
    required: 'El motivo del reporte es requerido',
  },
  detalle: {
    max: 'El detalle no puede superar los 500 caracteres',
    required: 'Debes especificar el detalle cuando el motivo es "otro"',
  },
  objetivo: {
    invalid: 'El objetivo debe ser "propio" o "tercero"',
    required: 'Debes indicar hacia quién es el acoso',
  },
};
// ─────────────────────────────────────────────────────────────────────────────
// Parámetros de POST /reportes/:tipo/:id: solo los tipos reportables
const reportarParamSchema = z.object({
  tipo: z
    .string()
    .refine(
      (tipo) => tiposReportables().includes(tipo),
      'Este contenido no se puede reportar',
    ),
  id: z.string().uuid('El id no es válido'),
});

const crearReporteSchema = z
  .object({
    motivo: z.enum(MOTIVOS_REPORTE, {
      error: (issue) =>
        issue.input === undefined
          ? ERROR_MESSAGES.motivo.required
          : ERROR_MESSAGES.motivo.invalid,
    }),
    detalle: z.string().max(500, ERROR_MESSAGES.detalle.max).trim().optional(),
    objetivo: z
      .enum(['propio', 'tercero'], ERROR_MESSAGES.objetivo.invalid)
      .optional(),
  })
  .refine(
    (data) =>
      !MOTIVOS_QUE_REQUIEREN_DETALLE.includes(data.motivo) ||
      (data.detalle && data.detalle.length > 0),
    {
      message: ERROR_MESSAGES.detalle.required,
      path: ['detalle'],
    },
  )
  .refine(
    (data) =>
      !MOTIVOS_QUE_REQUIEREN_OBJETIVO.includes(data.motivo) || !!data.objetivo,
    {
      message: ERROR_MESSAGES.objetivo.required,
      path: ['objetivo'],
    },
  );
// ─────────────────────────────────────────────────────────────────────────────
const RESULTADOS_CIERRE = ['resuelto', 'descartado', 'contenido_eliminado'];
const RESPUESTA_MIN = 5;
const RESPUESTA_MAX = 500; // coincide con Reporte.nota_resolucion (VarChar 500)

const listarReportesQuerySchema = paginacionQuerySchema.extend({
  vista: z
    .enum(['pendientes', 'historial'], { error: 'Vista inválida' })
    .default('pendientes'),
  tipo: z
    .string()
    .refine(
      (tipo) => tiposContenidoValidos().includes(tipo),
      'Tipo de contenido inválido',
    )
    .optional(),
  // solo los contenidos en cuarentena (vista Pendientes)
  solo_cuarentena: z.literal('1').optional(),
  // solo los cerrados sin decisión de la moderación (vista Historial)
  sin_decision: z.literal('1').optional(),
});

const cerrarReporteSchema = z.object({
  resultado: z.enum(RESULTADOS_CIERRE, {
    error: (issue) =>
      issue.input === undefined
        ? 'El resultado del cierre es requerido'
        : 'Resultado de cierre inválido',
  }),
  respuesta: z.discriminatedUnion(
    'tipo',
    [
      z.object({ tipo: z.literal('predeterminada') }),
      z.object({
        tipo: z.literal('personalizada'),
        texto: z
          .string({ error: 'El mensaje personalizado es requerido' })
          .trim()
          .min(
            RESPUESTA_MIN,
            `El mensaje debe tener al menos ${RESPUESTA_MIN} caracteres`,
          )
          .max(
            RESPUESTA_MAX,
            `El mensaje no puede superar ${RESPUESTA_MAX} caracteres`,
          ),
      }),
    ],
    {
      error:
        'Debes elegir una respuesta predeterminada o escribir una personalizada',
    },
  ),
});

// Eliminación directa («Eliminar (moderación)»). El motivo y la nota son
// internos: solo los ven las administradoras en el historial.
const NOTA_MIN = 5;
const NOTA_MAX = 500;

const MOTIVOS_POR_CLASE = {
  [CLASES_ELIMINACION.NORMAS]: MOTIVOS_REPORTE,
  [CLASES_ELIMINACION.LIMPIEZA]: MOTIVOS_LIMPIEZA,
};

const eliminarContenidoSchema = z
  .object({
    clase: z.enum(Object.values(CLASES_ELIMINACION), {
      error: 'Indica si incumple las normas o es limpieza',
    }),
    motivo: z.string({ error: 'El motivo es requerido' }),
    nota: z
      .string({ error: 'La nota no es válida' })
      .trim()
      .max(NOTA_MAX, `La nota no puede superar ${NOTA_MAX} caracteres`)
      .optional(),
  })
  .refine(
    ({ clase, motivo }) => MOTIVOS_POR_CLASE[clase].includes(motivo),
    { message: 'El motivo no es válido', path: ['motivo'] },
  )
  .refine(
    ({ motivo, nota }) =>
      motivo === 'otro' ? (nota?.length ?? 0) >= NOTA_MIN : true,
    {
      message: `Explica el motivo (mínimo ${NOTA_MIN} caracteres)`,
      path: ['nota'],
    },
  );
// ─────────────────────────────────────────────────────────────────────────────
// Archivo guardado como evidencia de un reporte
const evidenciaParamSchema = z.object({
  id: z.string().uuid('El id no es válido'),
  archivo_id: z.string().uuid('El id del archivo no es válido'),
});
// ─────────────────────────────────────────────────────────────────────────────
export {
  evidenciaParamSchema,
  eliminarContenidoSchema,
  reportarParamSchema,
  crearReporteSchema,
  listarReportesQuerySchema,
  cerrarReporteSchema,
  MOTIVOS_REPORTE,
};
