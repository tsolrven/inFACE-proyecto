import Button from '@/shared/components/ui/Button';
import GaleriaImagenes from '@/shared/post/images/GaleriaImagenes';
import {
  abrirArchivoEnPestana,
  descargarArchivo,
  esMimeTexto,
} from '@/shared/api/archivos.api';
import { formatearTamanio } from '@/shared/lib/archivos';
import { mensajeDeError } from '@/shared/lib/errores';
import { mostrarToast } from '@/shared/stores/toastStore';

// lo que el navegador puede mostrar (prepararVista en el backend); el resto
// solo se descarga
function sePuedeVer({ tipo_mime: mime = '' }) {
  return (
    /^(image|audio)\//.test(mime) ||
    mime === 'application/pdf' ||
    esMimeTexto(mime)
  );
}

function Archivos({ archivos, base }) {
  async function ejecutar(accion, archivo, mensaje) {
    try {
      await accion({ ...archivo, base });
    } catch (err) {
      mostrarToast(mensajeDeError(err, mensaje));
    }
  }

  return (
    <div>
      <p className='mb-1.5 text-[11px] font-semibold text-neutral-500'>
        Archivos ({archivos.length})
      </p>
      {base && (
        <GaleriaImagenes archivos={archivos.map((a) => ({ ...a, base }))} />
      )}
      <ul className='mt-1.5 flex flex-col gap-1'>
        {archivos.map((a) => (
          <li
            key={a.id}
            className='flex items-center gap-2 text-[12px] text-neutral-300'
          >
            <i className='ti ti-paperclip text-[13px] text-neutral-500' />
            <span className='min-w-0 flex-1 truncate'>
              {a.nombre_archivo}
              <span className='text-neutral-600'>
                {' '}
                {formatearTamanio(a.tamanio)}
              </span>
            </span>
            {base && sePuedeVer(a) && (
              <Button
                size='sm'
                icon='ti-eye'
                onClick={() =>
                  ejecutar(
                    abrirArchivoEnPestana,
                    a,
                    'No se pudo abrir el archivo.',
                  )
                }
              >
                Ver
              </Button>
            )}
            {base && (
              <Button
                size='sm'
                icon='ti-download'
                onClick={() =>
                  ejecutar(
                    descargarArchivo,
                    a,
                    'No se pudo descargar el archivo.',
                  )
                }
              >
                Descargar
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Copia guardada de un contenido (copiaContenido.js en el backend): textos,
// datos y archivos. Los enlaces se muestran como texto a propósito: pueden ser
// lo reportado y no conviene abrirlos sin querer.
//   titulo: de la publicación; un comentario no tiene.
//   base:   ruta para abrir sus archivos. Sin ella solo se listan los nombres.
export default function CopiaContenido({ copia, tipo, titulo, base = null }) {
  // `datos` y `archivos` no existen en las primeras copias del historial
  const { partes, datos = [], archivos = [], recortado } = copia;
  const vacio = partes.length === 0;

  return (
    <div className='flex flex-col gap-2.5'>
      {titulo && tipo !== 'comentario' && (
        <p className='whitespace-pre-line break-words text-[13px] font-medium leading-relaxed text-neutral-100'>
          {titulo}
        </p>
      )}

      {vacio ? (
        <p className='text-[12px] italic text-neutral-500'>
          {tipo === 'comentario'
            ? 'No tenía texto, solo una imagen.'
            : 'No tenía más texto que el título.'}
        </p>
      ) : (
          <div className='flex flex-col gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5'>
          {partes.map(({ etiqueta, texto }, i) => (
            <div key={i}>
              {etiqueta && (
                <p className='mb-0.5 text-[11px] font-semibold text-neutral-500'>
                  {etiqueta}
                </p>
              )}
              <p
                className={`whitespace-pre-wrap break-words leading-relaxed text-neutral-300 ${etiqueta?.startsWith('Código') ? 'font-mono text-[12px]' : 'text-[12.5px]'}`}
              >
                {texto}
              </p>
            </div>
          ))}
        </div>
      )}
      {recortado && (
        <p className='text-[11px] text-neutral-600'>
          Era más largo: se guardó solo el comienzo.
        </p>
      )}

      {datos.length > 0 && (
        <dl className='grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]'>
          {datos.map(({ etiqueta, valor }) => (
            <div
              key={etiqueta}
              className='contents'
            >
              <dt className='text-neutral-500'>{etiqueta}</dt>
              <dd className='min-w-0 break-words text-neutral-300'>{valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {archivos.length > 0 && (
        <Archivos
          archivos={archivos}
          base={base}
        />
      )}
    </div>
  );
}