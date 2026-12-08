import { useEffect, useState } from 'react';
import { cargarExtensionLenguaje } from '@/features/materials/utils/codeLanguages';

// Resaltado del lenguaje, cargado bajo demanda. Mientras llega (o si la carga
// falla) el código se ve sin colores. Al cambiar de lenguaje no se muestra el
// resaltado del anterior.
export function useExtensionLenguaje(lenguaje) {
  const [cargado, setCargado] = useState({ lenguaje: null, extension: [] });

  useEffect(() => {
    let vigente = true;
    cargarExtensionLenguaje(lenguaje)
      .catch(() => [])
      .then((extension) => {
        if (vigente) setCargado({ lenguaje, extension });
      });
    return () => {
      vigente = false;
    };
  }, [lenguaje]);

  return cargado.lenguaje === lenguaje ? cargado.extension : [];
}