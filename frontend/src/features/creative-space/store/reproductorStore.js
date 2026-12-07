import { create } from 'zustand';

//* Estado del reproductor global de audio. Vive fuera de las páginas para que la canción
//* siga sonando (y se pueda pausar o saltar) aunque la persona cambie de sección.
//* Cada pista de la cola: { id, archivoId, titulo, artista, obraId, portadaId }
export const useReproductorStore = create((set, get) => ({
  cola: [],
  indice: -1,
  reproduciendo: false,
  expandido: false, // vista grande a pantalla completa

  reproducir: (cola, indice = 0) => {
    if (!cola?.length) return;
    set({
      cola,
      indice: Math.min(Math.max(indice, 0), cola.length - 1),
      reproduciendo: true,
    });
  },
  alternar: () => {
    if (get().indice < 0) return;
    set((s) => ({ reproduciendo: !s.reproduciendo }));
  },
  fijarReproduciendo: (reproduciendo) => set({ reproduciendo }),
  siguiente: () => {
    const { indice, cola } = get();
    if (indice < 0) return;
    if (indice < cola.length - 1) set({ indice: indice + 1, reproduciendo: true });
    else set({ reproduciendo: false }); // terminó la cola: queda en la última, en pausa
  },
  anterior: () => {
    const { indice } = get();
    if (indice > 0) set({ indice: indice - 1, reproduciendo: true });
  },
  expandir: () => set({ expandido: true }),
  contraer: () => set({ expandido: false }),
  cerrar: () => set({ cola: [], indice: -1, reproduciendo: false, expandido: false }),
}));

export const pistaActual = (s) => (s.indice >= 0 ? s.cola[s.indice] : null);

export const crearPista = ({ id, archivoId, titulo, obra }) => ({
  id: id ?? archivoId,
  archivoId,
  titulo,
  artista: obra?.autor?.nombre_usuario ? `u/${obra.autor.nombre_usuario}` : null,
  obraId: obra?.id ?? null,
  portadaId: obra?.portada_id ?? null,
});