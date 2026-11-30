import { useRef } from 'react';
import { useEnPantalla } from '@/shared/hooks/useEnPantalla';
import { useImagenAutenticada } from '@/shared/post/images/useImagenAutenticada';

const DESPLAZAMIENTO = 4; // px entre cada hoja de la pila

// Miniatura de la tarjeta de un hilo: la PRIMERA imagen adjunta, 4:3 y
// recortada (nunca deformada). Si hay más, se ven "hojas" apiladas detrás
// (máx. 2) y una insignia con el total; solo se descarga la primera. Se pide
// cuando la tarjeta está por entrar en pantalla. Sin imágenes no ocupa lugar.
export default function MiniaturaHilo({ archivos }) {
  const imagenes = (archivos ?? []).filter((a) =>
    a.tipo_mime?.startsWith('image/'),
  );
  const portada = imagenes[0];

  const ref = useRef(null);
  const visible = useEnPantalla(ref, { margen: '300px' });
  const { data: url, isError } = useImagenAutenticada(portada?.id, {
    enabled: visible && !!portada,
  });

  if (!portada) return null;

  const hojas = Math.min(imagenes.length - 1, 2);

  return (
    // el padding deja lugar a las hojas, que asoman arriba a la derecha
    // celular: tamaño fijo y centrada; desde sm se estira al alto del
    // contenido de la tarjeta (el flex hace que el hijo lo llene)
    <div
      ref={ref}
      className='flex flex-shrink-0 self-center sm:self-stretch'
      style={{
        paddingTop: hojas * DESPLAZAMIENTO,
        paddingRight: hojas * DESPLAZAMIENTO,
      }}
    >
      <div className='relative h-16 w-[84px] sm:h-auto sm:min-h-[96px] sm:w-36 xl:min-h-[112px] xl:w-44'>
        {Array.from({ length: hojas }, (_, i) => {
          const nivel = hojas - i; // la más lejana primero
          return (
            <span
              key={nivel}
              aria-hidden='true'
              className={`absolute inset-0 rounded-[10px] border border-white/[0.1] ${nivel === 1 ? 'bg-[#2A2A32]' : 'bg-[#24242B]'}`}
              style={{
                transform: `translate(${nivel * DESPLAZAMIENTO}px, ${-nivel * DESPLAZAMIENTO}px)`,
              }}
            />
          );
        })}

        <div className='relative h-full w-full overflow-hidden rounded-[10px] border border-white/[0.07] bg-[#17171B]'>
          {url ? (
            <img
              src={url}
              alt=''
              decoding='async'
              draggable={false}
              className='h-full w-full object-cover'
            />
          ) : (
            <div className='flex h-full w-full items-center justify-center text-neutral-700'>
              <i
                className={`ti ${isError ? 'ti-photo-off' : 'ti-photo'} text-xl sm:text-2xl`}
              />
            </div>
          )}

          {imagenes.length > 1 && (
            <span className='absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-px text-[10px] font-semibold text-neutral-100'>
              <i className='ti ti-photo text-[11px]' />
              {imagenes.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}