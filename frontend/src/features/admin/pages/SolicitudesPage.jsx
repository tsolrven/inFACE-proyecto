import { useState } from 'react';
import FilaSolicitud from '@/features/admin/components/FilaSolicitud';
import ListaPaginada from '@/features/admin/components/ListaPaginada';
import SolicitudDetalleModal from '@/features/admin/components/SolicitudDetalleModal';
import { useColaSolicitudes } from '@/features/admin/hooks/useSolicitudesAdmin';

// Solo las pendientes. Aprobadas y rechazadas están en el Historial; las
// canceladas, en Historial → Cierres sin decisión.
export default function SolicitudesPage() {
  const [abierta, setAbierta] = useState(null);
  const consulta = useColaSolicitudes({ estado: 'pendiente' });
  const solicitudes = consulta.data?.pages.flatMap((p) => p.items) ?? [];
  const total = consulta.data?.pages[0]?.meta?.total ?? 0;

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>
        Solicitudes de cargo
      </h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Revisa las solicitudes pendientes de CEE y tutor. Lo que ya decidiste
        queda en el Historial.
      </p>

      <ListaPaginada
        consulta={consulta}
        items={solicitudes}
        total={`${total} solicitud${total === 1 ? '' : 'es'} pendiente${total === 1 ? '' : 's'}`}
        error='No se pudieron cargar las solicitudes.'
        vacio={{
          titulo: 'No hay solicitudes pendientes',
          detalle: 'Cuando alguien solicite un cargo, va a aparecer acá.',
        }}
      >
        {(s) => (
          <FilaSolicitud
            solicitud={s}
            onAbrir={() => setAbierta(s.id)}
          />
        )}
      </ListaPaginada>

      {abierta && (
        <SolicitudDetalleModal
          id={abierta}
          onClose={() => setAbierta(null)}
        />
      )}
    </div>
  );
}