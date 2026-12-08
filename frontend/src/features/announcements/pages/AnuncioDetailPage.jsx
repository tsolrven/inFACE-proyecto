import { RutaAcademicaRoute } from '@/app/router/guards';
import AnnouncementsPage from '@/features/announcements/pages/AnnouncementsPage';
import AnuncioDetailModal from '@/features/announcements/components/AnuncioDetailModal';

// Entrando por link directo: la lista queda de fondo y el detalle encima.
// Superadmin y docente no tienen anuncios propios: de fondo ven lo mismo que
// en /anuncios-oficiales (el aviso para entrar por las comunidades).
export default function AnuncioDetailPage() {
  return (
    <>
      <RutaAcademicaRoute modulo='anuncios'>
        <AnnouncementsPage />
      </RutaAcademicaRoute>
      <AnuncioDetailModal />
    </>
  );
}