import { create } from 'zustand';

// Texto de la búsqueda de Usuarios. Vive en un store y no en el estado de la
// página para que siga ahí al volver de una ficha. Solo en memoria: se pierde
// al recargar.
export const useUsuariosBusquedaStore = create((set) => ({
  texto: '',
  setTexto: (texto) => set({ texto }),
}));