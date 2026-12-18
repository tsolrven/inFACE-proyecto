import { formatearFechaSancion } from '@/shared/moderation/sancionUi';
import { nombreDeUsuario } from '@/shared/moderation/reportUi';
import {
  TIPOS_HISTORIAL,
  describirAccion,
  describirMotivo,
  describirOrigen,
} from '@/features/admin/utils/historialUi';

// Resumen de una acción: qué se hizo, por qué, quién y cuándo. Es el mismo en
// la lista del Historial (recortado) y en su detalle.
export default function EncabezadoAccion({ accion, completo = false }) {
  const meta = TIPOS_HISTORIAL[accion.tipo];
  const origen = describirOrigen(accion);
  const motivo = describirMotivo(accion);

  return (
    <>
      <div className='mb-1.5 flex flex-wrap items-center gap-2'>
        <i
          className={`ti ${meta?.icono ?? 'ti-history'} text-[13px] text-neutral-500`}
        />
        <span className='text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
          {meta?.titulo ?? accion.tipo}
        </span>
        {origen && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${accion.detalle.origen === 'reportes'
                ? 'bg-amber-400/10 text-amber-400'
                : 'bg-sky-400/10 text-sky-400'
              }`}
          >
            {origen}
          </span>
        )}
      </div>
      <p
        className={`break-words text-[13px] leading-relaxed text-neutral-100 ${completo ? '' : 'line-clamp-3'}`}
      >
        {describirAccion(accion)}
      </p>
      {motivo && (
        <p
          className={`mt-1 break-words text-[12px] leading-relaxed text-neutral-400 ${completo ? 'whitespace-pre-line' : 'line-clamp-2'}`}
        >
          Motivo: {motivo}
        </p>
      )}
      <p className='mt-2 text-[11.5px] text-neutral-500'>
        {meta?.quien ?? 'Acción de'}:{' '}
        <span className='font-medium text-neutral-300'>
          {nombreDeUsuario(accion.admin)}
        </span>
        {` · ${formatearFechaSancion(accion.creado_en)}`}
      </p>
    </>
  );
}