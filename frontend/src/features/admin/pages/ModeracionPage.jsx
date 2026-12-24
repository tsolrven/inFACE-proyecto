import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import ChipsFiltro from '@/features/admin/components/ChipsFiltro';
import FilaCola from '@/features/admin/components/FilaCola';
import ListaPaginada from '@/features/admin/components/ListaPaginada';
import ReportesContenidoModal from '@/features/admin/components/ReportesContenidoModal';
import { useColaReportes } from '@/features/admin/hooks/useModeracion';
import { ETIQUETA_TIPO } from '@/shared/moderation/reportUi';

const TIPOS = Object.entries(ETIQUETA_TIPO).map(([id, label]) => ({
  id,
  label,
}));

// Solo lo pendiente. Lo ya decidido está en el Historial; lo que se cerró
// porque el autor lo borró, en Historial → Cierres sin decisión.
export default function ModeracionPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tipoParam = searchParams.get('tipo');
  const tipo = TIPOS.some((t) => t.id === tipoParam) ? tipoParam : null;
  const soloCuarentena = searchParams.get('cuarentena') === '1';

  // al volver de una obra, producto o proyecto (páginas completas), su
  // detalle se abre de nuevo
  const [abierto, setAbierto] = useState(() => {
    const reporte = location.state?.reportesModal;
    return reporte ? { tipo: reporte.tipo, id: reporte.id } : null;
  });
  const qc = useQueryClient();

  useEffect(() => {
    if (!location.state?.reportesModal) return;
    navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: null,
    });
  }, [location, navigate]);

  function cambiarParam(clave, valor) {
    setSearchParams((params) => {
      if (valor) params.set(clave, valor);
      else params.delete(clave);
      return params;
    });
  }

  // al cerrar el detalle se refresca todo: el moderador pudo haber cerrado
  // reportes o eliminado el contenido desde "Ver contenido"
  function cerrarDetalle() {
    setAbierto(null);
    qc.invalidateQueries({ queryKey: ['reporte'] });
  }

  const consulta = useColaReportes({
    vista: 'pendientes',
    tipo,
    soloCuarentena,
  });
  const grupos = (consulta.data?.pages.flatMap((p) => p.items) ?? []).map(
    (g) => ({ ...g, clave: `${g.tipo_contenido}:${g.contenido_id}` }),
  );
  const total = consulta.data?.pages[0]?.meta?.total ?? 0;

  return (
    <div className='mx-auto w-full max-w-[820px] px-6 py-10'>
      <h1 className='mb-1.5 text-xl font-bold text-neutral-100'>Reportes</h1>
      <p className='mb-6 text-[13.5px] leading-relaxed text-neutral-400'>
        Revisa los reportes pendientes, agrupados por contenido. Lo que ya
        decidiste queda en el Historial.
      </p>

      <div className='mb-4 flex flex-wrap items-center gap-1.5'>
        <ChipsFiltro
          opciones={TIPOS}
          valor={tipo}
          onCambiar={(t) => cambiarParam('tipo', t)}
        />
        <button
          type='button'
          aria-pressed={soloCuarentena}
          onClick={() => cambiarParam('cuarentena', soloCuarentena ? null : '1')}
          className={`ml-auto flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${soloCuarentena
              ? 'border-orange-500 bg-orange-500/10 text-orange-400'
              : 'border-white/[0.07] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
            }`}
        >
          <i className='ti ti-eye-off text-[13px]' />
          Solo en cuarentena
        </button>
      </div>

      <ListaPaginada
        consulta={consulta}
        items={grupos}
        total={`${total} contenido${total === 1 ? '' : 's'} con reportes pendientes`}
        error='No se pudieron cargar los reportes.'
        vacio={
          soloCuarentena
            ? {
              titulo: 'Un contenido entra en cuarentena cuando varias personas lo reportan. Los anuncios no: aparecen como prioritarios.',
              detalle:
                'Un contenido entra en cuarentena cuando varias personas lo reportan.',
            }
            : {
              titulo: 'No hay reportes pendientes',
              detalle: 'Cuando alguien reporte contenido, va a aparecer acá.',
            }
        }
      >
        {(grupo) => (
          <FilaCola
            grupo={grupo}
            onAbrir={() =>
              setAbierto({ tipo: grupo.tipo_contenido, id: grupo.contenido_id })
            }
          />
        )}
      </ListaPaginada>

      {abierto && (
        <ReportesContenidoModal
          tipo={abierto.tipo}
          id={abierto.id}
          onClose={cerrarDetalle}
        />
      )}
    </div>
  );
}