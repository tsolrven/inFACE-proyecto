import { useState } from 'react';
import Modal, { ModalHeader } from '@/shared/components/ui/Modal';
import Button from '@/shared/components/ui/Button';
import Campo from '@/shared/components/form/Campo';
import { inputClasses } from '@/shared/components/form/inputClasses';
import { mensajeDeError } from '@/shared/lib/errores';
import { mostrarToast } from '@/shared/stores/toastStore';
import { MODULOS } from '@/shared/config/modulos';
import { useFijarAnuncio } from '@/features/announcements/hooks/useAnuncios';
import { hoyEnChile } from '@/features/announcements/utils/destacado';

// Fija un anuncio como destacado, o cambia su fecha si ya lo está. La fecha es
// opcional: sin ella queda destacado hasta que alguien lo quite.
export default function DestacarAnuncioModal({ anuncio, onClose }) {
  const yaDestacado = !!anuncio.fijado_en;
  const fijarMut = useFijarAnuncio();
  const [hasta, setHasta] = useState(anuncio.destacado_hasta ?? '');
  const [error, setError] = useState(null);

  function intentarCerrar() {
    if (!fijarMut.isPending) onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await fijarMut.mutateAsync({
        id: anuncio.id,
        fijado: true,
        destacado_hasta: hasta || null,
      });
      mostrarToast(yaDestacado ? 'Fecha actualizada' : 'Anuncio destacado');
      onClose();
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo destacar el anuncio.'));
    }
  }

  return (
    <Modal
      open
      onClose={intentarCerrar}
      maxWidth='420px'
      className={MODULOS.anuncios.color.tema}
    >
      <ModalHeader onClose={intentarCerrar}>
        <span className='text-[15px] font-semibold text-neutral-100'>
          {yaDestacado ? 'Cambiar fecha del destacado' : 'Destacar anuncio'}
        </span>
      </ModalHeader>

      <form
        onSubmit={handleSubmit}
        className='flex flex-col gap-3.5 p-5'
      >
        <Campo
          label='Destacar hasta (opcional)'
          extra={
            hasta && (
              <button
                type='button'
                onClick={() => setHasta('')}
                className='text-[11.5px] font-medium text-neutral-500 transition-colors hover:text-neutral-200'
              >
                Quitar fecha
              </button>
            )
          }
        >
          <input
            type='date'
            value={hasta}
            min={hoyEnChile()}
            onChange={(e) => setHasta(e.target.value)}
            aria-label='Destacar hasta'
            className={`${inputClasses} [color-scheme:dark]`}
          />
        </Campo>
        <p className='text-[11.5px] leading-relaxed text-neutral-500'>
          El día elegido se incluye completo; después vuelve a la lista normal.
          Sin fecha, queda destacado hasta que alguien lo quite.
        </p>

        {error && (
          <p className='rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2 text-[12px] text-red-400'>
            {error}
          </p>
        )}

        <div className='mt-1 flex justify-end gap-2'>
          <Button
            type='button'
            variant='ghost'
            onClick={intentarCerrar}
            disabled={fijarMut.isPending}
          >
            Cancelar
          </Button>
          <Button
            type='submit'
            variant='primary'
            loading={fijarMut.isPending}
          >
            {yaDestacado ? 'Guardar' : 'Destacar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}