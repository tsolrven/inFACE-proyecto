import { Link, useLocation } from 'react-router-dom';
import AvatarUsuario from '@/shared/mascota/AvatarUsuario';
import Resaltado from '@/features/search/components/Resaltado';
import { GRUPOS } from '@/features/search/grupos';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';

const ICONO_BASE =
  'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[10px] bg-white/[0.05] text-[18px] text-neutral-400';

export default function ResultadoFila({ grupo, resultado, busqueda }) {
  const cfg = GRUPOS[grupo];
  const location = useLocation();
  // foro, materiales y anuncios: detalle como modal con la búsqueda de fondo
  const estado = cfg.modal ? { backgroundLocation: location } : undefined;

  if (grupo === 'usuarios') {
    return (
      <Link
        to={cfg.ruta(resultado)}
        className='flex items-center gap-3 rounded-[12px] px-3 py-2.5 transition hover:bg-white/[0.04]'
      >
        <AvatarUsuario
          usuario={resultado}
          className='h-11 w-11 border border-pink-500/30'
        />
        <div className='min-w-0 flex-1'>
          <div className='truncate text-[13.5px] font-semibold text-neutral-100'>
            <Resaltado
              texto={resultado.nombre_completo || resultado.nombre_usuario}
              busqueda={busqueda}
            />
          </div>
          <div className='truncate text-[12px] text-neutral-500'>
            u/
            <Resaltado
              texto={resultado.nombre_usuario}
              busqueda={busqueda}
            />
            {resultado.carrera && ` · ${resultado.carrera.nombre}`}
          </div>
        </div>
      </Link>
    );
  }

  const autor = resultado.autor?.nombre_usuario;
  return (
    <Link
      to={cfg.ruta(resultado)}
      state={estado}
      className='flex items-start gap-3 rounded-[12px] px-3 py-2.5 transition hover:bg-white/[0.04]'
    >
      <div className={ICONO_BASE}>
        <i className={`ti ${cfg.icono}`} />
      </div>
      <div className='min-w-0 flex-1'>
        <div className='truncate text-[13.5px] font-semibold text-neutral-100'>
          <Resaltado
            texto={resultado.titulo}
            busqueda={busqueda}
          />
        </div>
        {resultado.resumen && (
          <p className='mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-neutral-400'>
            <Resaltado
              texto={resultado.resumen}
              busqueda={busqueda}
            />
          </p>
        )}
        <div className='mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-neutral-600'>
          {autor && (
            <span>
              u/
              <Resaltado
                texto={autor}
                busqueda={busqueda}
              />
            </span>
          )}
          {resultado.carreras?.length > 0 && (
            <span className='font-semibold text-neutral-400'>
              · {resultado.carreras.join(' · ')}
            </span>
          )}
          {resultado.detalle && <span>· {resultado.detalle}</span>}
          {resultado.subtipo && <span>· {resultado.subtipo}</span>}
          {resultado.fecha && (
            <span>· {formatearTiempoRelativo(resultado.fecha)}</span>
          )}
          {resultado.etiquetas?.map((e) => (
            <span
              key={e}
              className='rounded-full bg-white/[0.05] px-1.5 py-px text-neutral-500'
            >
              {e}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}
