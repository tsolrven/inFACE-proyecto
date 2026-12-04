import ActividadFeed from '@/shared/post/activity/ActividadFeed';
import AnuncioCard from '@/features/announcements/components/AnuncioCard';
import { MODULOS } from '@/shared/config/modulos';

const rutaDeAnuncio = (padre) =>
  padre.tipo_contenido === 'anuncio'
    ? `/anuncios-oficiales/${padre.id}`
    : null;

const PUBLICACIONES = {
  label: 'Anuncios',
  icono: MODULOS.anuncios.icono,
  vacio: 'Aún no hay anuncios publicados.',
};

// Actividad del perfil en anuncios (props: ver ActividadFeed)
export default function AnnouncementsActividad(props) {
  return (
    <ActividadFeed
      {...props}
      tipo='anuncio'
      publicaciones={PUBLICACIONES}
      renderPublicacion={(anuncio) => <AnuncioCard anuncio={anuncio} />}
      rutaDeComentario={rutaDeAnuncio}
    />
  );
}