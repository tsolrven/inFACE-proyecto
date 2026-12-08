import { apiFetch } from '@/shared/api/client';
import { buildQuery } from '@/shared/api/buildQuery';

//* GET /buscar. categoria 'todo' trae unos pocos resultados de cada grupo; una categoría concreta, su lista paginada
export async function buscarGlobal({ q, categoria = 'todo', pagina = 1, signal }) {
  const qs = buildQuery({ q, categoria, pagina });
  const res = await apiFetch(`/buscar?${qs}`, { signal });
  return res.data;
}
