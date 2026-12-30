import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  listarApuntes,
  obtenerApunte,
  crearApunte,
  actualizarApunte,
  eliminarApunte,
} from '@/features/materials/api/materials.api';
import {
  buscarContenido,
  parchearContenido,
  quitarContenido,
} from '@/shared/post/cache';
import {
  eliminarContenido,
  invalidarTrasModerar,
} from '@/shared/moderation/eliminacion';
import {
  eliminarArchivo,
  sincronizarArchivos,
  subirArchivos,
} from '@/shared/api/archivos.api';

export const apunteKeys = {
  list: (filtros) => ['apunte', 'list', filtros],
  detail: (id) => ['apunte', 'detail', id],
};

export function useApuntesFeed(filtros) {
  return useInfiniteQuery({
    queryKey: apunteKeys.list(filtros),
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const { apuntes, meta } = await listarApuntes({
        ...filtros,
        pagina: pageParam,
        signal,
      });
      return { items: apuntes, meta };
    },
    getNextPageParam: (ultima) =>
      ultima.meta?.hasNext ? ultima.meta.page + 1 : undefined,
    // al cambiar la búsqueda o un filtro se mantienen los resultados
    // anteriores mientras llegan los nuevos (sin parpadeo del spinner)
    placeholderData: keepPreviousData,
  });
}

export function useApunte(id) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: apunteKeys.detail(id),
    queryFn: ({ signal }) => obtenerApunte(id, { signal }),
    // al abrir desde el feed se muestra al instante lo que ya se conoce
    placeholderData: () => buscarContenido(qc, 'apunte', id) ?? undefined,
  });
}

export function useCrearApunte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, archivos }) => crearApunte(payload, archivos),
    onSuccess: (apunte) => {
      // la respuesta tiene la forma del detalle: abrirlo no hace otra petición
      qc.setQueryData(apunteKeys.detail(apunte.id), apunte);
      qc.invalidateQueries({ queryKey: ['apunte', 'list'] });
    },
  });
}

// `quitar`: ids de archivos a eliminar · `nuevos`: File[] a subir.
// `payload` null = solo cambian los archivos (el PATCH marca "editado", así que
// no se llama si el texto no cambió).
// Devuelve { apunte, fallos: { fallidosQuitar, fallidosSubir } }: las
// operaciones de archivos que fallaron, con su error (el texto ya quedó
// guardado). El aviso lo arma avisoFallosArchivos.
export function useEditarApunte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload = null,
      quitar = [],
      nuevos = [],
      subirPrimero = false,
    }) => {
      // El backend exige que el material conserve al menos un archivo, link o
      // snippet en cada paso. Si este PATCH toca links o snippet y además hay
      // archivos nuevos (ej: se quita el único link y se sube un archivo), los
      // archivos tienen que existir ANTES del PATCH.
      const tocaLinksOSnippet =
        payload?.links !== undefined || payload?.codigo_snippet !== undefined;
      const subirAntesDelTexto =
        subirPrimero && nuevos.length > 0 && tocaLinksOSnippet;

      // 0. Solo en ese caso: archivos nuevos primero
      const subidosAntes = subirAntesDelTexto
        ? await subirArchivos('apunte', id, nuevos)
        : null;

      // 1. Texto: si falla, no se toca nada más (y se deshacen las subidas
      // de antes, para que un reintento no deje archivos duplicados)
      let actualizado = null;
      if (payload) {
        try {
          actualizado = await actualizarApunte(id, payload);
        } catch (error) {
          if (subidosAntes) {
            await Promise.allSettled(
              subidosAntes.exitosos.map((archivo) =>
                eliminarArchivo(archivo.id),
              ),
            );
          }
          throw error;
        }
      }

      // 2. Archivos que faltan (los nuevos ya subidos no se vuelven a subir)
      const { fallidosQuitar, fallidosSubir } = await sincronizarArchivos(
        'apunte',
        id,
        { quitar, nuevos: subidosAntes ? [] : nuevos, subirPrimero },
      );
      // los nuevos se subieron en el paso 0 o en el 2: sus fallos, de donde vengan
      const noSubidos = subidosAntes ? subidosAntes.fallidos : fallidosSubir;

      // 3. La respuesta del PATCH trae los archivos de ANTES de sincronizar:
      // si cambiaron, se pide el apunte de nuevo. Si eso falla, null = se
      // invalida y se recarga (mejor que parchear con una lista vieja).
      let apunte = actualizado;
      if (!actualizado || quitar.length > 0 || nuevos.length > 0) {
        try {
          apunte = await obtenerApunte(id);
        } catch {
          apunte = null;
        }
      }

      return {
        apunte,
        fallos: { fallidosQuitar, fallidosSubir: noSubidos },
      };
    },
    onSuccess: ({ apunte }, { id, payload }) => {
      if (!apunte) {
        qc.invalidateQueries({ queryKey: ['apunte'] });
        return;
      }
      parchearContenido(qc, 'apunte', id, apunte);
      // si cambió de ramo o categoría, debe salir de las listas filtradas por
      // la anterior
      if (payload?.ramo_id || payload?.categoria) {
        qc.invalidateQueries({ queryKey: ['apunte', 'list'] });
      }
    },
  });
}

export function useEliminarApunte() {
  const qc = useQueryClient();
  return useMutation({
    // { id, moderacion }: con `moderacion` elimina como administradora
    mutationFn: (datos) => eliminarContenido('apunte', datos, eliminarApunte),
    onSuccess: (_data, { id, moderacion }) => {
      quitarContenido(qc, 'apunte', id);
      // marca el detalle como viejo sin pedirlo de nuevo
      qc.invalidateQueries({
        queryKey: apunteKeys.detail(id),
        refetchType: 'none',
      });
      qc.invalidateQueries({ queryKey: ['guardados', 'apunte'] });
      if (moderacion) invalidarTrasModerar(qc);
    },
  });
}
