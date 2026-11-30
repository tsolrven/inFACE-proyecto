import { createContext, useContext } from 'react';

// true dentro del panel flotante: sus secciones (RpCard, filtros) se dibujan
// sin recuadro propio, separadas por líneas (estilo Reddit). En el panel
// clásico (otras páginas) es false y siguen como tarjetas.
export const PanelIntegradoContext = createContext(false);

export function usePanelIntegrado() {
  return useContext(PanelIntegradoContext);
}