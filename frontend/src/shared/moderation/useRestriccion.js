import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/shared/auth/authStore';
import { queryClient } from '@/shared/api/queryClient';
import { obtenerMiRestriccion } from './sanciones.api';

//! RESTRICCIÓN DE LA CUENTA: bloquea de antemano lo que el backend rechazaría
//! (crear y editar contenido; ver exigirSinRestriccion). El backend sigue
//! validando: esto solo evita que la persona lo descubra al pulsar.

export const MENSAJE_RESTRICCION =
  'Tu cuenta está restringida: no puedes realizar esta acción.';

const restriccionKey = ['sanciones', 'me'];

// Restricción aplicada con la sesión abierta: client.js avisa al recibir el
// 403 y se vuelve a consultar, así se bloquea el resto de los botones.
window.addEventListener('auth:account-restricted', () => {
  queryClient.invalidateQueries({ queryKey: restriccionKey });
});

function bloquear(e) {
  e.preventDefault();
  e.stopPropagation();
}

// Se ponen al final del botón ({...propsBloqueo}) para pisar su onClick.
// aria-disabled y no disabled: sigue enfocable, el lector de pantalla lo
// anuncia como desactivado y el tooltip aparece (estilo en index.css).
const PROPS_BLOQUEO = Object.freeze({
  'aria-disabled': true,
  'data-restringido': '',
  title: MENSAJE_RESTRICCION,
  onClick: bloquear,
});

export function useRestriccion() {
  const usuarioId = useAuthStore((s) => s.usuario?.id);
  const { data } = useQuery({
    queryKey: restriccionKey,
    queryFn: obtenerMiRestriccion,
    enabled: !!usuarioId,
    // una restricción nueva o revocada se nota al volver a la pestaña o, a
    // más tardar, en un minuto
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const restriccion = data?.restriccion ?? null;
  // al cumplirse el plazo se levanta aunque la próxima consulta no haya llegado
  const restringida =
    !!restriccion && new Date(restriccion.hasta) > new Date();

  return {
    restringida,
    restriccion: restringida ? restriccion : null,
    propsBloqueo: restringida ? PROPS_BLOQUEO : {},
  };
}