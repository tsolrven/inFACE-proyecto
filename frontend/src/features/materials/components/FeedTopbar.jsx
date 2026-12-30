import { useEffect, useRef, useState } from 'react';
import { TIPOS_ARCHIVO_FILTRO } from '@/features/materials/utils/fileMeta';
import { metaDeCategoria } from '@/features/materials/utils/categorias';
import PildoraRamoActiva from '@/shared/components/PildoraRamoActiva';
import { PILDORA_QUITAR } from '@/shared/components/layout/pildorasFiltro';
import Button from '@/shared/components/ui/Button';
import { useFiltrosStore } from '@/features/materials/store/filtrosStore';
import { useRestriccion } from '@/shared/moderation/useRestriccion';
import { MODULOS } from '@/shared/config/modulos';

const ORDENES = [
  { valor: 'recientes', label: 'Recientes', icono: 'ti-clock' },
  { valor: 'populares', label: 'Más votados', icono: 'ti-flame' },
];

export default function FeedTopbar({ carreraId, onAbrirSubida }) {
  const { propsBloqueo } = useRestriccion();
  const orden = useFiltrosStore((s) => s.filtros.orden);
  const ramoId = useFiltrosStore((s) => s.filtros.ramo_id);
  const tipoArchivo = useFiltrosStore((s) => s.filtros.tipo_archivo);
  const categoria = useFiltrosStore((s) => s.filtros.categoria);
  const setFiltro = useFiltrosStore((s) => s.setFiltro);
  const [ordenAbierto, setOrdenAbierto] = useState(false);
  const ordenRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (ordenRef.current && !ordenRef.current.contains(e.target)) {
        setOrdenAbierto(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const ordenActual = ORDENES.find((o) => o.valor === orden) ?? ORDENES[0];
  const categoriaActiva = metaDeCategoria(categoria);
  const tipoActivo = tipoArchivo
    ? TIPOS_ARCHIVO_FILTRO.find((t) => t.value === tipoArchivo)
    : null;

  return (
    <div className='mb-3 flex flex-wrap items-center gap-2'>
      {/* filtros activos (solo si hay; se eligen desde las tarjetas o el panel) */}
      <div className='flex min-w-0 flex-wrap items-center gap-1.5'>
        <PildoraRamoActiva
          carreraId={carreraId}
          ramoId={ramoId}
          onQuitar={() => setFiltro('ramo_id', null)}
        />
        {categoriaActiva && (
          <button
            type='button'
            onClick={() => setFiltro('categoria', null)}
            aria-label={`Quitar filtro: ${categoriaActiva.label}`}
            title='Quitar filtro'
            className={`${PILDORA_QUITAR} bg-white/[0.12] text-neutral-100`}
          >
            <i className={`ti ${categoriaActiva.icon} text-[13px]`} />
            {categoriaActiva.label}
            <i className='ti ti-x text-[12px]' />
          </button>
        )}
        {tipoActivo && (
          <button
            type='button'
            onClick={() => setFiltro('tipo_archivo', null)}
            aria-label={`Quitar filtro: ${tipoActivo.label}`}
            title='Quitar filtro'
            className={PILDORA_QUITAR}
            style={{ background: tipoActivo.bg, color: tipoActivo.color }}
          >
            <i className={`ti ${tipoActivo.icon} text-[13px]`} />
            {tipoActivo.label}
            <i className='ti ti-x text-[12px]' />
          </button>
        )}
      </div>

      <div className='ml-auto'>
        <div
          className='relative'
          ref={ordenRef}
        >
          <button
            type='button'
            onClick={() => setOrdenAbierto((abierto) => !abierto)}
            aria-expanded={ordenAbierto}
            aria-haspopup='true'
            className='flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 px-3 text-[12.5px] font-medium text-neutral-100 transition-colors hover:border-white/60 hover:bg-white/[0.08] hover:text-white'
          >
            <i className={`ti ${ordenActual.icono} text-sm`} />
            {ordenActual.label}
            <i
              className={`ti ti-chevron-down text-xs transition-transform ${ordenAbierto ? 'rotate-180' : ''}`}
            />
          </button>

          {ordenAbierto && (
            <div className='absolute right-0 top-[calc(100%+6px)] z-[450] w-[190px] overflow-hidden rounded-2xl border border-white/10 bg-[#1E1E24] shadow-[0_14px_40px_rgba(0,0,0,0.5)]'>
              {ORDENES.map((o) => (
                <button
                  key={o.valor}
                  type='button'
                  onClick={() => {
                    setFiltro('orden', o.valor);
                    setOrdenAbierto(false);
                  }}
                  aria-pressed={orden === o.valor}
                  className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-[12.5px] transition-colors hover:bg-white/[0.04] ${orden === o.valor ? MODULOS.materiales.color.texto : 'text-neutral-300'}`}
                >
                  <i className={`ti ${o.icono} text-[15px]`} />
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {onAbrirSubida && (
        <Button
          variant='secondary'
          icon='ti-upload'
          onClick={onAbrirSubida}
          {...propsBloqueo}
          className={`rounded-full! border-white/35! gap-2! text-[13px]! font-semibold! text-neutral-100! ${MODULOS.materiales.color.hoverBoton} [&_i]:text-[18px]`}
        >
          Subir material
        </Button>
      )}
    </div>
  );
}
