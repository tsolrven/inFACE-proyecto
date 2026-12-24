import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import ChipsFiltro from '@/features/admin/components/ChipsFiltro';
import FilaCola from '@/features/admin/components/FilaCola';
import FilaSolicitud from '@/features/admin/components/FilaSolicitud';
import ListaPaginada from '@/features/admin/components/ListaPaginada';
import ReportesContenidoModal from '@/features/admin/components/ReportesContenidoModal';
import SolicitudDetalleModal from '@/features/admin/components/SolicitudDetalleModal';
import { useColaReportes } from '@/features/admin/hooks/useModeracion';
import { useColaSolicitudes } from '@/features/admin/hooks/useSolicitudesAdmin';

const OPCIONES = [{ id: 'solicitudes', label: 'Solicitudes canceladas' }];

// Reportes cerrados porque el autor borró el contenido (o cayó con su
// publicación). Se abren con el detalle de Reportes: copia, autor y sancionar.
// Como el contenido ya no existe, no hay «Ver publicación» desde aquí.
function ReportesSinDecision() {
  const qc = useQueryClient();
  const [abierto, setAbierto] = useState(null);
  const consulta = useColaReportes({ vista: 'historial', sinDecision: true });
  const grupos = (consulta.data?.pages.flatMap((p) => p.items) ?? []).map(
    (g) => ({ ...g, clave: `${g.tipo_contenido}:${g.contenido_id}` }),
  );
  const total = consulta.data?.pages[0]?.meta?.total ?? 0;

  function cerrar() {
    setAbierto(null);
    qc.invalidateQueries({ queryKey: ['reporte'] });
  }

  return (
    <>
      <ListaPaginada
        consulta={consulta}
        items={grupos}
        total={`${total} contenido${total === 1 ? '' : 's'}`}
        vacio={{ titulo: 'No hay reportes cerrados sin decisión' }}
        error='No se pudieron cargar los reportes.'
      >
        {(g) => (
          <FilaCola
            grupo={g}
            onAbrir={() =>
              setAbierto({ tipo: g.tipo_contenido, id: g.contenido_id })
            }
          />
        )}
      </ListaPaginada>
      {abierto && (
        <ReportesContenidoModal
          tipo={abierto.tipo}
          id={abierto.id}
          onClose={cerrar}
        />
      )}
    </>
  );
}

function SolicitudesCanceladas() {
  const [abierta, setAbierta] = useState(null);
  const consulta = useColaSolicitudes({ estado: 'cancelada' });
  const solicitudes = consulta.data?.pages.flatMap((p) => p.items) ?? [];
  const total = consulta.data?.pages[0]?.meta?.total ?? 0;

  return (
    <>
      <ListaPaginada
        consulta={consulta}
        items={solicitudes}
        total={`${total} solicitud${total === 1 ? '' : 'es'}`}
        vacio={{ titulo: 'No hay solicitudes canceladas' }}
        error='No se pudieron cargar las solicitudes.'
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
    </>
  );
}

// Lo que se cerró sin que la moderación decidiera: no queda en el registro de
// acciones, pero puede servir de evidencia.
//   cierre: null (reportes) | 'solicitudes'
export default function CierresSinDecision({ cierre, onCambiar }) {
  return (
    <>
      <div className='mb-2'>
        <ChipsFiltro
          opciones={OPCIONES}
          valor={cierre}
          onCambiar={onCambiar}
          todos='Reportes'
        />
      </div>
      <p className='mb-4 text-[11.5px] text-neutral-500'>
        {cierre === 'solicitudes'
          ? 'Solicitudes de cargo que retiró quien las hizo.'
          : 'Reportes cerrados porque el autor borró el contenido, o porque cayó junto con su publicación. Se conserva la copia y puedes sancionar si corresponde.'}
      </p>
      {cierre === 'solicitudes' ? (
        <SolicitudesCanceladas />
      ) : (
        <ReportesSinDecision />
      )}
    </>
  );
}