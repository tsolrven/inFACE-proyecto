import { z } from 'zod';

const BUSQUEDA_MIN = 2;
const BUSQUEDA_MAX = 50;

// Los resultados muestran «@nombre_usuario»: un @ inicial se ignora (si no,
// la búsqueda literal no encuentra nada). Los límites se miden sin él.
const buscarUsuariosQuerySchema = z.object({
  q: z
    .string({ error: 'Escribe un nombre para buscar' })
    .trim()
    .transform((v) => v.replace(/^@+/, '').trim())
    .pipe(
      z
        .string()
        .min(BUSQUEDA_MIN, `Escribe al menos ${BUSQUEDA_MIN} caracteres`)
        .max(BUSQUEDA_MAX, `No puede superar ${BUSQUEDA_MAX} caracteres`),
    ),
});

const LISTAS_REPORTES = ['recibidos', 'realizados', 'eliminados'];

const reportesUsuarioQuerySchema = z.object({
  lista: z.enum(LISTAS_REPORTES, { error: 'La lista no es válida' }),
});

export {
  buscarUsuariosQuerySchema,
  reportesUsuarioQuerySchema,
  BUSQUEDA_MIN,
  BUSQUEDA_MAX,
};