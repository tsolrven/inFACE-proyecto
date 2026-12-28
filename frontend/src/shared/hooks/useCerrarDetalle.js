import { useLocation, useNavigate } from 'react-router-dom';
import { MODULOS } from '@/shared/config/modulos';
import { ROLES } from '@/shared/auth/roles';
import { useAuthStore } from '@/shared/auth/authStore';

// Devuelve la función que cierra un detalle académico. Si se abrió desde una
// lista, vuelve a ella. Si se entró directo (campana, enlace o recarga): a la
// página del módulo cuando el contenido es de la carrera propia, y si no, a la
// comunidad de su carrera. Superadmin y docente van siempre a la comunidad: no
// usan las páginas académicas (ver RutaAcademicaRoute).
// - modulo: 'foro' | 'materiales' | 'anuncios'
// - carreras: código o códigos de las carreras del contenido (ramo.carreras o
//   carrera.codigo). Sin ellas (no cargó), se va a la página del módulo.
export function useCerrarDetalle(modulo, carreras) {
  const navigate = useNavigate();
  const location = useLocation();
  const usuario = useAuthStore((s) => s.usuario);

  return () => {
    if (location.state?.backgroundLocation) {
      navigate(-1);
      return;
    }

    const codigos = [].concat(carreras ?? []);
    const propia = usuario?.carreras?.[0]?.codigo;
    const esPropia = codigos.includes(propia);
    const soloComunidades =
      usuario?.rol === ROLES.SUPERADMIN || usuario?.rol === ROLES.DOCENTE;

    if (codigos.length === 0 || (esPropia && !soloComunidades)) {
      navigate(MODULOS[modulo].ruta, { replace: true });
      return;
    }

    // un ramo compartido tiene varias carreras: se prefiere la propia
    const codigo = (esPropia ? propia : codigos[0]).toLowerCase();
    navigate(`/comunidad/${codigo}?pestana=${modulo}`, { replace: true });
  };
}