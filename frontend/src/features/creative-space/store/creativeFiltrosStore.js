import { create } from 'zustand';

const FILTROS_INICIALES = {
  tipo: null,
  orden: 'recientes',
  hashtag: null,
  busqueda: '',
};

export const useCreativeFiltrosStore = create((set, get) => ({
  filtros: { ...FILTROS_INICIALES },
  contexto: null,
  entrarContexto: (contexto) => {
    if (get().contexto === contexto) return;
    set({ contexto, filtros: { ...FILTROS_INICIALES } });
  },
  setFiltro: (key, value) =>
    set((state) => ({ filtros: { ...state.filtros, [key]: value } })),
  resetFiltros: () => set({ filtros: { ...FILTROS_INICIALES } }),
}));