import { useAuthStore } from '@/shared/auth/authStore';
import { esStaff } from '@/shared/auth/roles';

// El 3 debe coincidir con UMBRAL_CUARENTENA (backend, reportesOcultos.js)
const TEXTO_STAFF = 'Oculto automáticamente por umbral de reportes (3+).';
const TEXTO_AUTOR =
  'Esta publicación recibió múltiples reportes de la comunidad y está oculta temporalmente mientras un moderador la revisa.';
const TEXTO_AUTOR_COMENTARIO =
  'Este comentario recibió múltiples reportes de la comunidad y está oculto temporalmente mientras un moderador lo revisa.';

// Franja en el detalle de una publicación en cuarentena (en_cuarentena), para
// quien puede verla: el staff, su autor o un participante. Mismos colores que
// ChipCuarentena. Con `comentario` es una línea bajo el texto, sin recuadro.
export default function AvisoCuarentena({
  className = 'mb-4',
  comentario = false,
}) {
  const staff = useAuthStore((s) => esStaff(s.usuario?.rol));

  if (comentario) {
    return (
      <p className='mb-1.5 text-[11.5px] leading-relaxed text-orange-400'>
        {staff ? TEXTO_STAFF : TEXTO_AUTOR_COMENTARIO}
      </p>
    );
  }

  return (
    <div
      className={`rounded-[10px] bg-orange-500/15 px-3 py-2 text-[12.5px] leading-relaxed text-orange-400 ring-1 ring-inset ring-orange-500/30 ${className}`}
    >
      {staff ? TEXTO_STAFF : TEXTO_AUTOR}
    </div>
  );
}