//! contenedor del panel derecho (ancho, scroll, padding), colapsable igual que el sidebar
//! izquierdo. En mobile no compite por espacio con el contenido principal: el clásico se
//! oculta y el `flotante` pasa a un botón −/+ abajo a la derecha (PanelFlotanteMovil).
//! `flotante`: tarjeta independiente junto al feed (foro, materiales, anuncios,
//! comunidades), con su propio scroll y un botón circular −/+ en la esquina.
//! Sin `flotante`, el panel clásico pegado al borde (las demás páginas).

import { useEffect, useRef, useState } from 'react';
import { useUiStore } from '@/shared/stores/uiStore';
import useMediaQuery from '@/shared/hooks/useMediaQuery';
import { PanelIntegradoContext } from '@/shared/components/layout/panelIntegrado';

// Bajo lg (64rem en Tailwind 4): botón −/+ abajo a la derecha del feed y el
// panel encima del contenido, abriéndose hacia arriba. Empieza cerrado y su
// estado es local: no toca la preferencia de escritorio (localStorage) y
// vuelve a cerrarse al cambiar de página. Se cierra también al tocar fuera
// o con Escape.
function PanelFlotanteMovil({ children }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    function alTocarFuera(e) {
      if (!ref.current?.contains(e.target)) setAbierto(false);
    }
    function alPulsarTecla(e) {
      if (e.key === 'Escape') setAbierto(false);
    }
    document.addEventListener('pointerdown', alTocarFuera);
    document.addEventListener('keydown', alPulsarTecla);
    return () => {
      document.removeEventListener('pointerdown', alTocarFuera);
      document.removeEventListener('keydown', alPulsarTecla);
    };
  }, [abierto]);

  return (
    // Ancla sin tamaño, pegada arriba de la zona con scroll (sticky). Desde
    // ahí, una columna del alto visible de la zona (100cqh) deja el botón
    // abajo, sin importar cuánto mida el feed. La columna no captura clics:
    // solo el panel y el botón.
    <div className='sticky top-0 z-[200] h-0 w-0 flex-shrink-0 self-start'>
      <div
        ref={ref}
        className='pointer-events-none absolute right-1 top-0 flex h-[100cqh] flex-col items-end justify-end gap-2 pb-4'
      >
        {abierto && (
          <div className='scrollbar-oculta pointer-events-auto max-h-[calc(100cqh_-_5rem)] w-[260px] max-w-[calc(100vw_-_2rem)] overflow-y-auto overflow-x-hidden rounded-[16px] border border-white/[0.07] bg-[#17171B] shadow-[0_14px_40px_rgba(0,0,0,0.6)]'>
            <PanelIntegradoContext value={true}>
              <div className='flex flex-col divide-y-3 divide-neutral-950'>
                {children}
              </div>
            </PanelIntegradoContext>
          </div>
        )}

        <button
          type='button'
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-label={abierto ? 'Ocultar panel' : 'Mostrar panel'}
          title={abierto ? 'Ocultar panel' : 'Mostrar panel'}
          className='pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] bg-[#26262D] text-neutral-300 shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-colors hover:border-white/30 hover:text-white'
        >
          <i className={`ti ${abierto ? 'ti-minus' : 'ti-plus'} text-base`} />
        </button>
      </div>
    </div>
  );
}

export default function RightPanel({ children, flotante = false }) {
  const colapsado = useUiStore((s) => s.panelDerechoColapsado);
  const togglePanel = useUiStore((s) => s.togglePanelDerecho);
  const esEscritorio = useMediaQuery('(min-width: 64rem)');

  if (flotante && !esEscritorio) {
    return <PanelFlotanteMovil>{children}</PanelFlotanteMovil>;
  }

  if (flotante) {
    // sticky dentro de la zona con scroll de la página; mide el alto
    // visible de esa zona (100cqh: la zona es contenedor de tamaño)
    return (
      <aside
        className={`sticky top-0 mt-12 hidden h-[calc(100cqh_-_3rem)] flex-shrink-0 self-start transition-[width] duration-300 ease-out lg:flex ${colapsado ? 'w-9' : 'w-[260px]'
          }`}
      >
        {/* scroll propio del panel (barra oculta para no recortar el ancho) */}
        <div className='scrollbar-oculta w-full overflow-y-auto overflow-x-hidden py-4 pr-3'>
          <div
            // cerrado: sigue montado (la transición es suave) pero inerte:
            // ni Tab ni lectores de pantalla llegan a su contenido
            inert={colapsado}
            className={`w-[248px] overflow-hidden rounded-[16px] bg-[#17171B] transition-opacity duration-200 ${colapsado ? 'opacity-0' : 'opacity-100'
              }`}
          >
            {/* un solo panel: secciones sin recuadro, separadas por líneas del
                color del fondo de la página, de borde a borde (estilo Reddit) */}
            <PanelIntegradoContext value={true}>
              <div className='flex flex-col divide-y-3 divide-neutral-950'>
                {children}
              </div>
            </PanelIntegradoContext>
          </div>
        </div>

        {/* anclado al aside (no al contenido que se desplaza): mismo lugar
            abierto o cerrado, centrado sobre la esquina superior derecha */}
        <button
          type='button'
          onClick={togglePanel}
          aria-expanded={!colapsado}
          aria-label={colapsado ? 'Mostrar panel' : 'Ocultar panel'}
          title={colapsado ? 'Mostrar panel' : 'Ocultar panel'}
          className='absolute right-0 top-1 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-white/[0.14] bg-[#26262D] text-neutral-300 shadow-md transition-colors hover:border-white/30 hover:text-white'
        >
          <i className={`ti ${colapsado ? 'ti-plus' : 'ti-minus'} text-[13px]`} />
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`relative hidden flex-shrink-0 flex-col overflow-y-auto border-l border-white/[0.07] bg-[#17171B] transition-[width] duration-200 lg:flex ${colapsado ? 'w-[44px]' : 'w-[240px]'
        }`}
    >
      {/* botón para ocultar/mostrar el panel, mismo patrón que el sidebar izquierdo */}
      <button
        onClick={togglePanel}
        title={colapsado ? 'Mostrar panel' : 'Ocultar panel'}
        className={`sticky top-0 z-10 flex flex-shrink-0 items-center justify-center gap-1.5 border-b border-white/[0.07] bg-[#17171B] py-2.5 text-[11px] font-medium text-neutral-500 transition hover:text-neutral-200 ${colapsado ? '' : 'px-3.5'
          }`}
      >
        <i
          className={`ti ${colapsado ? 'ti-layout-sidebar-right-expand' : 'ti-layout-sidebar-right-collapse'} text-[15px]`}
        />
        {!colapsado && <span>Ocultar panel</span>}
      </button>

      {!colapsado && (
        <div className='flex flex-col gap-3 overflow-y-auto p-3.5'>
          {children}
        </div>
      )}
    </aside>
  );
}