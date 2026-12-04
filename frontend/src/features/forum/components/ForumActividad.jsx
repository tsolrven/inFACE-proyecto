import ActividadFeed from '@/shared/post/activity/ActividadFeed';
import HiloCard from '@/features/forum/components/HiloCard';
import { MODULOS } from '@/shared/config/modulos';

const rutaDeHilo = (padre) =>
  padre.tipo_contenido === 'hilo' ? `/foro-por-ramos/${padre.id}` : null;

const PUBLICACIONES = {
  label: 'Hilos',
  icono: MODULOS.foro.icono,
  vacio: 'Aún no hay hilos publicados.',
};

// Actividad del perfil en el foro (props: ver ActividadFeed)
export default function ForumActividad(props) {
  return (
    <ActividadFeed
      {...props}
      tipo='hilo'
      publicaciones={PUBLICACIONES}
      renderPublicacion={(hilo) => <HiloCard hilo={hilo} />}
      rutaDeComentario={rutaDeHilo}
    />
  );
}