// Texto que se guardó al eliminar un contenido (copiarCuerpoContenido en el
// backend). null: el registro es anterior a que se guardara.
export default function CopiaContenido({ copia, tipo }) {
  if (!copia) {
    return (
      <p className='mt-2 text-[12px] italic text-neutral-500'>
        Este registro es anterior a que se guardara el texto de lo eliminado.
      </p>
    );
  }

  const { partes, recortado, sin_copiar } = copia;
  return (
    <div className='mt-2 flex flex-col gap-2'>
      {partes.length > 0 ? (
        <div className='flex max-h-[300px] flex-col gap-3 overflow-y-auto rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5'>
          {partes.map(({ etiqueta, texto }, i) => (
            <div key={etiqueta ?? i}>
              {etiqueta && (
                <p className='mb-0.5 text-[11px] font-semibold text-neutral-500'>
                  {etiqueta}
                </p>
              )}
              <p className='whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-neutral-300'>
                {texto}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className='text-[12px] italic text-neutral-500'>
          {tipo === 'comentario'
            ? 'No tenía texto, solo una imagen.'
            : 'No tenía más texto que el título.'}
        </p>
      )}
      <p className='text-[11px] text-neutral-600'>
        Copia del texto al eliminarlo; los archivos no se conservan.
        {recortado && ' Era más largo: se guardó solo el comienzo.'}
        {sin_copiar > 0 &&
          ` Tenía ${sin_copiar} capítulo${sin_copiar === 1 ? '' : 's'} que no se copia${sin_copiar === 1 ? '' : 'n'}.`}
      </p>
    </div>
  );
}