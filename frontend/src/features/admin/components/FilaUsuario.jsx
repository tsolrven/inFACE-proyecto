import { Link, useLocation } from 'react-router-dom';
import { CARGO_LABEL } from '@/shared/auth/roles';
import {
  etiquetaRol,
  textoSancion,
  fechaDeCargo,
  ESTADO_CUENTA_LABEL,
  ESTADO_CUENTA_BADGE,
} from '@/features/admin/utils/usuarioUi';

const CHIP = 'rounded-full px-2 py-0.5 text-[10.5px] font-semibold';

// Una fila de la lista de usuarios. Abre su ficha, que vuelve a esta misma
// lista (con su filtro).
export default function FilaUsuario({ usuario }) {
  const location = useLocation();
  const {
    id,
    nombre_usuario,
    nombre_completo,
    rol,
    carreras,
    estado_cuenta,
    cargos,
    sanciones,
    reportes_pendientes,
  } = usuario;

  return (
    <Link
      to={`/admin/usuarios/${id}`}
      state={{ volverA: location.pathname + location.search }}
      className='flex items-start justify-between gap-3 rounded-[12px] border border-white/[0.06] bg-[#1E1E24] p-4 transition-colors hover:border-white/[0.16]'
    >
      <div className='min-w-0'>
        <p className='truncate text-[13.5px] font-semibold text-neutral-100'>
          {nombre_completo?.trim() || `@${nombre_usuario}`}
        </p>
        {nombre_completo?.trim() && (
          <p className='truncate text-[12.5px] text-neutral-400'>
            @{nombre_usuario}
          </p>
        )}
        <p className='mt-1 truncate text-[11.5px] text-neutral-500'>
          {carreras.length > 0
            ? carreras.map((c) => c.nombre).join(' · ')
            : 'Sin carrera'}
        </p>
        {cargos.map((c) => (
          <p
            key={c.id}
            className='mt-1 text-[11.5px] text-neutral-400'
          >
            {CARGO_LABEL[c.tipo] ?? c.tipo} · {c.carrera.codigo} · vence el{' '}
            {fechaDeCargo(c.hasta)}
          </p>
        ))}
      </div>

      <div className='flex flex-shrink-0 flex-col items-end gap-1.5'>
        {rol !== 'estudiante' && (
          <span className={`${CHIP} bg-pink-500/10 text-pink-400`}>
            {etiquetaRol(usuario)}
          </span>
        )}
        {ESTADO_CUENTA_LABEL[estado_cuenta] && (
          <span className={`${CHIP} ${ESTADO_CUENTA_BADGE[estado_cuenta]}`}>
            {ESTADO_CUENTA_LABEL[estado_cuenta]}
          </span>
        )}
        {sanciones.map((s) => (
          <span
            key={s.id}
            className={`${CHIP} bg-red-500/10 text-red-400`}
          >
            {textoSancion(s)}
          </span>
        ))}
        {reportes_pendientes > 0 && (
          <span className={`${CHIP} bg-amber-400/10 text-amber-400`}>
            {reportes_pendientes}{' '}
            {reportes_pendientes === 1
              ? 'reporte pendiente'
              : 'reportes pendientes'}
          </span>
        )}
      </div>
    </Link>
  );
}