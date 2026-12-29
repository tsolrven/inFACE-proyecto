import { z } from 'zod';
import { paginacionQuerySchema } from '../../shared/validation/common.schemas.js';
import { FILTROS_USUARIO } from './usuariosFiltros.service.js';

const BUSQUEDA_MIN = 2;
const BUSQUEDA_MAX = 100; // cabe un correo completo

// Sin `q` ni `filtro`: todos los usuarios registrados.
// Los resultados muestran «@nombre_usuario»: un @ inicial se ignora (si no,
// la búsqueda literal no encuentra nada). Los límites se miden sin él.
const listarUsuariosQuerySchema = paginacionQuerySchema.extend({
  q: z
    .string({ error: 'Escribe un nombre o correo para buscar' })
    .trim()
    .transform((v) => v.replace(/^@+/, '').trim())
    .pipe(
      z
        .string()
        .min(BUSQUEDA_MIN, `Escribe al menos ${BUSQUEDA_MIN} caracteres`)
        .max(BUSQUEDA_MAX, `No puede superar ${BUSQUEDA_MAX} caracteres`),
    )
    .optional(),
  filtro: z.enum(FILTROS_USUARIO, { error: 'El filtro no es válido' }).optional(),
});

// Lo eliminado por moderación sale del Historial (?grupo=eliminaciones):
// también incluye lo que nadie reportó.
const LISTAS_REPORTES = ['recibidos', 'realizados'];

const reportesUsuarioQuerySchema = z.object({
  lista: z.enum(LISTAS_REPORTES, { error: 'La lista no es válida' }),
});

export {
  listarUsuariosQuerySchema,
  reportesUsuarioQuerySchema,
  BUSQUEDA_MIN,
  BUSQUEDA_MAX,
};