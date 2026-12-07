import { RutaAcademicaRoute } from '@/app/router/guards';
import ForumPage from '@/features/forum/pages/ForumPage';
import HiloDetailModal from '@/features/forum/components/HiloDetailModal';

// Entrando por link directo: la lista queda de fondo y el detalle encima.
// Superadmin y docente no tienen foro propio: de fondo ven lo mismo que en
// /foro-por-ramos (el aviso para entrar por las comunidades).
export default function HiloDetailPage() {
  return (
    <>
      <RutaAcademicaRoute modulo='foro'>
        <ForumPage />
      </RutaAcademicaRoute>
      <HiloDetailModal />
    </>
  );
}