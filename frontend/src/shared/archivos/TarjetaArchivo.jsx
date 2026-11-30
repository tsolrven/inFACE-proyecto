import { useRef } from 'react';
import {
  abrirArchivoEnPestana,
  descargarArchivo,
  esMimeTexto,
} from '@/shared/api/archivos.api';
import { formatearTamanio } from '@/shared/lib/archivos';
import { mostrarToast } from '@/shared/stores/toastStore';
import { useEnPantalla } from '@/shared/hooks/useEnPantalla';
import { useMiniaturaPdf } from '@/shared/pdf/pdfDatos';
import { useImagenAutenticada } from '@/shared/post/images/useImagenAutenticada';

const META_PDF = { icon: 'ti-file-type-pdf', color: '#E8546A' };
const META_IMAGEN = { icon: 'ti-photo', color: '#FBBF24' };
const META_GENERICA = { icon: 'ti-file', color: '#9898A8' };

function tipoDe(mime = '') {
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'imagen';
  return 'otro';
}

// Tarjeta tipo Gmail para un archivo adjunto.
//   PDF:    miniatura de la primera página + franja con ícono y nombre
//   Imagen: la imagen ocupa toda la tarjeta (sin franja)
//   Otro:   ícono grande del tipo + franja (Word, Excel, PowerPoint, ZIP, texto)
// Con el cursor (o el foco): nombre completo, peso y "Descargar".
// Clic: lo que el navegador puede mostrar (PDF, imagen, texto) se abre en una
// pestaña nueva; lo demás se descarga (y suma al contador de descargas).
// `meta`: { icon, color } del tipo; sin ella se deduce lo básico.
export default function TarjetaArchivo({ archivo, meta }) {
  const ref = useRef(null);
  const enPantalla = useEnPantalla(ref);
  const tipo = tipoDe(archivo.tipo_mime);
  const m =
    meta ??
    (tipo === 'pdf' ? META_PDF : tipo === 'imagen' ? META_IMAGEN : META_GENERICA);

  const { data: miniaturaPdf } = useMiniaturaPdf(archivo, {
    enabled: enPantalla && tipo === 'pdf',
  });
  const { data: urlImagen } = useImagenAutenticada(archivo.id, {
    enabled: enPantalla && tipo === 'imagen',
  });

  const vistaPrevia =
    tipo === 'pdf' ? miniaturaPdf : tipo === 'imagen' ? urlImagen : null;
  const seVeEnNavegador = tipo !== 'otro' || esMimeTexto(archivo.tipo_mime);
  const sinFranja = tipo === 'imagen';

  async function ver() {
    try {
      await abrirArchivoEnPestana(archivo);
    } catch (err) {
      mostrarToast(err.message || 'No se pudo abrir el archivo');
    }
  }

  async function descargar(e) {
    e?.stopPropagation();
    try {
      await descargarArchivo(archivo);
    } catch (err) {
      mostrarToast(err.message || 'No se pudo descargar el archivo');
    }
  }

  return (
    <div
      ref={ref}
      className='group relative h-[150px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#17171B] transition-colors hover:border-white/[0.2]'
    >
      {/* el botón cubre la tarjeta; lo visual va encima sin capturar clics */}
      <button
        type='button'
        onClick={seVeEnNavegador ? ver : descargar}
        aria-label={
          seVeEnNavegador
            ? `Abrir ${archivo.nombre_archivo} en una pestaña nueva`
            : `Descargar ${archivo.nombre_archivo}`
        }
        title={seVeEnNavegador ? undefined : 'Descargar'}
        className='absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-300'
      />

      <div
        className={`pointer-events-none relative overflow-hidden bg-white/[0.03] ${sinFranja ? 'h-full' : 'h-[106px]'}`}
      >
        {vistaPrevia ? (
          <img
            src={vistaPrevia}
            alt=''
            className={`h-full w-full object-cover ${tipo === 'pdf' ? 'bg-white object-top' : ''}`}
          />
        ) : (
          <div className='flex h-full items-center justify-center'>
            <i
              className={`ti ${m.icon} text-[44px]`}
              style={{ color: m.color, opacity: 0.75 }}
            />
          </div>
        )}
      </div>

      {sinFranja ? (
        // imagen sin franja: en celular, descargar flota sobre la imagen
        <button
          type='button'
          onClick={descargar}
          aria-label={`Descargar ${archivo.nombre_archivo}`}
          className='absolute bottom-2 right-2 z-10 hidden h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white [@media(hover:none)]:flex'
        >
          <i className='ti ti-download text-[15px]' />
        </button>
      ) : (
        <div className='pointer-events-none relative flex h-[44px] items-center gap-2 border-t border-white/[0.07] px-2.5'>
          <i
            className={`ti ${m.icon} flex-shrink-0 text-[17px]`}
            style={{ color: m.color }}
          />
          <span className='min-w-0 flex-1 truncate text-[12px] font-medium text-neutral-200'>
            {archivo.nombre_archivo}
          </span>
          {/* sin cursor (celular): descargar siempre a mano */}
          <button
            type='button'
            onClick={descargar}
            aria-label={`Descargar ${archivo.nombre_archivo}`}
            className='pointer-events-auto relative z-10 hidden h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-neutral-400 hover:bg-white/[0.08] [@media(hover:none)]:flex'
          >
            <i className='ti ti-download text-[15px]' />
          </button>
        </div>
      )}

      {/* capa al pasar el cursor o con foco de teclado */}
      <div className='pointer-events-none absolute inset-0 z-10 flex flex-col bg-[#26262D]/95 p-3 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden'>
        <div className='flex min-w-0 gap-2'>
          <i
            className={`ti ${m.icon} flex-shrink-0 text-[18px]`}
            style={{ color: m.color }}
          />
          <div className='min-w-0'>
            <p className='line-clamp-3 break-words text-[12px] font-semibold leading-snug text-neutral-100'>
              {archivo.nombre_archivo}
            </p>
            <p className='mt-1 text-[11px] text-neutral-400'>
              {formatearTamanio(archivo.tamanio)}
            </p>
          </div>
        </div>
        <button
          type='button'
          onClick={descargar}
          aria-label={`Descargar ${archivo.nombre_archivo}`}
          className='pointer-events-auto mt-auto ml-[26px] flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.15] text-neutral-200 transition-colors hover:bg-white/[0.1]'
        >
          <i className='ti ti-download text-[15px]' />
        </button>
      </div>
    </div>
  );
}