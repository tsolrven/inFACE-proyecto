import { useQuery } from '@tanstack/react-query';
import { listarCarreras } from '@/shared/api/catalog.api';

// Catálogo de carreras ({ id, nombre, codigo }, ordenadas por nombre). Una
// sola clave de caché para todas las páginas: no cambia durante la sesión,
// así que no se vuelve a pedir (mismo criterio que useRamosCarrera).
export function useCarreras() {
  return useQuery({
    queryKey: ['carreras'],
    queryFn: () => listarCarreras(),
    staleTime: Infinity,
  });
}