import { RutaAcademicaRoute } from '@/app/router/guards';
import MaterialsPage from '@/features/materials/pages/MaterialsPage';
import MaterialDetailModal from '@/features/materials/components/MaterialDetailModal';

// Entrando por link directo: el feed queda de fondo y el detalle encima.
// Superadmin y docente no tienen repositorio propio: de fondo ven lo mismo que
// en /repositorio-materiales (el aviso para entrar por las comunidades).
export default function MaterialDetailPage() {
  return (
    <>
      <RutaAcademicaRoute modulo='materiales'>
        <MaterialsPage />
      </RutaAcademicaRoute>
      <MaterialDetailModal />
    </>
  );
}