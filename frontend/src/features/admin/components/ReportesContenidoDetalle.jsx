import { Link, useLocation, useNavigate } from 'react-router-dom';
import Button from '@/shared/components/ui/Button';
import PanelCierre from '@/features/admin/components/PanelCierre';
import ReporteItem from '@/features/admin/components/ReporteItem';
import AutorPanel from '@/features/admin/components/AutorPanel';
import CopiaContenido from '@/features/admin/components/CopiaContenido';
import { useReportesDeContenido } from '@/features/admin/hooks/useModeracion';
import { useAuthStore } from '@/shared/auth/authStore';
import {
  ETIQUETA_TIPO,
  ICONO_POR_TIPO,
  rutaDeContenido,
  seAbreComoModal,
  etiquetaEliminacion,
} from '@/shared/moderation/reportUi';
import GaleriaImagenes from '@/shared/post/images/GaleriaImagenes';

function ListaReportes({ titulo, reportes }) {
  if (reportes.length === 0) return null;
  return (
    <section>
      <h3 className='mb-2.5 text-[13px] font-bold text-neutral-100'>
        {titulo} ({reportes.length})
      </h3>
      <div className='flex flex-col gap-2.5'>
        {reportes.map((reporte) => (
          <ReporteItem
            key={reporte.id}
            reporte={reporte}
          />
        ))}
      </div>
    </section>
  );
}

// Contenido reportado, su autor y sus reportes. Lo usan el modal de Reportes
// (con el panel para cerrarlos) y el detalle del Historial.
//   onCerrado: tras cerrar los reportes. Sin él es solo consulta: no se cierran
//              reportes, pero sí se puede sancionar y reintentar correos.
//   decision:  ids de los reportes que cerró una decisión del Historial; los
//              demás se listan aparte. null si el registro no los guardó.
//   copia:     texto guardado al eliminar (ver CopiaContenido). undefined si no
//              corresponde mostrarlo.
export default function ReportesContenidoDetalle({
  tipo,
  id,
  onCerrado,
  decision = null,
  copia,
}) {
  const navigate = useNavigate();
  // dentro de la página, esta es la ubicación de fondo (Reportes o Historial)
  const location = useLocation();
  const { data, isPending, isError, error, refetch } = useReportesDeContenido(
    tipo,
    id,
  );

  const soloConsulta = !onCerrado;
  const usuario = useAuthStore((s) => s.usuario);
  const contenido = data?.contenido;
  const pendientes =
    data?.reportes.filter((r) => r.estado === 'pendiente') ?? [];
  // conflicto de interés (el backend lo valida igual): contenido propio o
  // reportes creados por quien está viendo el panel
  const hayConflicto =
    !!usuario &&
    (contenido?.autor?.id === usuario.id ||
      pendientes.some((r) => r.reportador?.id === usuario.id));

  // un comentario se abre en la publicación a la que pertenece
  const destino =
    tipo === 'comentario'
      ? contenido?.padre
      : contenido?.existe
        ? { tipo, id }
        : null;
  const ruta = destino ? rutaDeContenido(destino.tipo, destino.id) : null;

  function verContenido() {
    // apunte, hilo y anuncio: su modal de detalle se abre encima de la
    // pantalla de reportes y este modal queda debajo. Obra, producto y
    // proyecto son páginas completas: se navega a ellas (Atrás vuelve aquí).
    if (seAbreComoModal(destino.tipo)) {
      navigate(ruta, { state: { backgroundLocation: location } });
    } else {
      navigate(ruta, {
        state: {
          reportesReturnTo: {
            path: `${location.pathname}${location.search}${location.hash}`,
            tipo,
            id,
          },
        },
      });
    }
  }

  const deLaDecision = decision
    ? (data?.reportes.filter((r) => decision.includes(r.id)) ?? [])
    : (data?.reportes ?? []);
  const otros = decision
    ? (data?.reportes.filter((r) => !decision.includes(r.id)) ?? [])
    : [];
  // la copia de un comentario es su texto completo: no se repite el extracto
  const ocultaTitulo = tipo === 'comentario' && !!copia;

  return (
    <>
      {isPending && (
        <div className='flex items-center justify-center py-12'>
          <i className='ti ti-loader-2 animate-spin text-2xl text-neutral-600' />
        </div>
      )}

      {isError && !data && (
        <div className='flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-400'>
          <span>{error?.message || 'No se pudo cargar el detalle.'}</span>
          <button
            type='button'
            onClick={() => refetch()}
            className='flex-shrink-0 font-semibold underline-offset-2 hover:underline'
          >
            Reintentar
          </button>
        </div>
      )}

      {data && (
        <>
          <section className='rounded-xl border border-white/[0.06] bg-[#111114] p-3.5'>
            <div className='mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-500'>
              <i className={`ti ${ICONO_POR_TIPO[tipo] ?? 'ti-flag'}`} />
              {ETIQUETA_TIPO[tipo] ?? tipo}
              {!contenido.existe && (
                <span className='rounded-full bg-neutral-500/10 px-2 py-0.5 text-[10.5px] normal-case tracking-normal'>
                  {etiquetaEliminacion(contenido.eliminado_por)}
                </span>
              )}
            </div>
            {/* un comentario solo con imagen no muestra "Sin vista previa" */}
            {!ocultaTitulo && (contenido.titulo || !contenido.imagen) && (
              <p className='whitespace-pre-line text-[13px] leading-relaxed text-neutral-100'>
                {contenido.titulo || (
                  <span className='italic text-neutral-600'>
                    Sin vista previa disponible
                  </span>
                )}
              </p>
            )}
            {contenido.imagen && (
              <div className='mt-2 w-[200px]'>
                <GaleriaImagenes archivos={[contenido.imagen]} />
              </div>
            )}
            {contenido.tenia_imagen && (
              <p className='mt-1.5 flex items-center gap-1 text-[11.5px] text-neutral-500'>
                <i className='ti ti-photo-off' />
                Tenía una imagen, eliminada junto con el comentario
              </p>
            )}
            {copia !== undefined && (
              <CopiaContenido
                copia={copia}
                tipo={tipo}
              />
            )}
            {ruta && (
              <div className='mt-2.5 flex justify-end'>
                <Button
                  size='sm'
                  icon='ti-external-link'
                  onClick={verContenido}
                >
                  {tipo === 'comentario'
                    ? 'Ver en su publicación'
                    : 'Ver contenido'}
                </Button>
              </div>
            )}
          </section>

          <AutorPanel
            autor={contenido.autor}
            referencia={{ tipo, id }}
          />

          <ListaReportes
            titulo={decision ? 'Reportes de esta decisión' : 'Reportes'}
            reportes={deLaDecision}
          />
          <ListaReportes
            titulo='Otros reportes de este contenido'
            reportes={otros}
          />

          {pendientes.length > 0 && soloConsulta && (
            <p className='rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[12.5px] text-amber-300'>
              Este contenido tiene reportes pendientes.{' '}
              <Link
                to='/admin/reportes'
                state={{ reportesModal: { tipo, id } }}
                className='font-semibold underline-offset-2 hover:underline'
              >
                Revisarlos en Reportes
              </Link>
            </p>
          )}

          {pendientes.length > 0 && !soloConsulta && hayConflicto && (
            <p className='rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[12.5px] text-amber-300'>
              Este caso te involucra (es tu contenido o un reporte tuyo):
              debe resolverlo otro moderador.
            </p>
          )}

          {pendientes.length > 0 && !soloConsulta && !hayConflicto && (
            <PanelCierre
              tipo={tipo}
              id={id}
              titulo={contenido.titulo}
              existe={contenido.existe}
              pendientes={pendientes.length}
              onCerrado={onCerrado}
            />
          )}
        </>
      )}
    </>
  );
}