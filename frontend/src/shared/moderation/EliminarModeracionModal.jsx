import { useState } from 'react';
import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import CharCounter from '@/shared/components/ui/CharCounter';
import { inputClasses } from '@/shared/components/form/inputClasses';
import {
  CLASES_ELIMINACION,
  ETIQUETA_CLASE,
  MOTIVOS_POR_CLASE,
  NOTA_MAX,
  NOTA_MIN,
  obtenerMotivoEliminacion,
} from '@/shared/moderation/eliminacion';

const CLASES = [
  {
    id: CLASES_ELIMINACION.NORMAS,
    detalle: 'El autor recibirá un aviso de que incumplió las normas.',
    icono: 'ti-gavel',
  },
  {
    id: CLASES_ELIMINACION.LIMPIEZA,
    detalle: 'El autor recibirá un aviso de que se retiró por mantenimiento.',
    icono: 'ti-eraser',
  },
];

// Confirmación de «Eliminar (moderación)» con su motivo. Se monta solo
// mientras está abierta (así empieza siempre vacía). Sobre contenido propio se
// usa ConfirmDialog, sin motivo.
//   nombre:    cómo se llama lo que se elimina («hilo», «material»…)
//   mensaje:   qué más se elimina con él
//   onEliminar: ({ clase, motivo, nota }) => void
export default function EliminarModeracionModal({
  nombre,
  mensaje,
  eliminando = false,
  error = null,
  onEliminar,
  onCancelar,
}) {
  const [clase, setClase] = useState(null);
  const [motivo, setMotivo] = useState(null);
  const [nota, setNota] = useState('');

  const elegido = obtenerMotivoEliminacion(clase, motivo);
  const exigeNota = !!elegido?.requiereDetalle;
  const notaLimpia = nota.trim();
  const puedeEliminar =
    !!elegido && (!exigeNota || notaLimpia.length >= NOTA_MIN);

  // los motivos dependen de la clase: al cambiarla se elige de nuevo
  function elegirClase(nueva) {
    if (nueva === clase) return;
    setClase(nueva);
    setMotivo(null);
  }

  function cerrar() {
    if (!eliminando) onCancelar();
  }

  return (
    <Modal
      open
      onClose={cerrar}
      maxWidth='480px'
    >
      <ModalHeader
        title={`Eliminar ${nombre} (moderación)`}
        subtitle={mensaje}
        onClose={cerrar}
      />
      <ModalBody className='flex flex-col gap-4'>
        <div className='flex flex-col gap-2'>
          {CLASES.map((c) => (
            <button
              key={c.id}
              type='button'
              aria-pressed={clase === c.id}
              onClick={() => elegirClase(c.id)}
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${clase === c.id
                  ? 'border-pink-500/50 bg-pink-500/[0.06]'
                  : 'border-white/[0.07] hover:border-white/[0.18]'
                }`}
            >
              <i
                className={`ti ${c.icono} mt-0.5 text-[16px] text-neutral-400`}
              />
              <span>
                <span className='block text-[13px] font-semibold text-neutral-100'>
                  {ETIQUETA_CLASE[c.id]}
                </span>
                <span className='block text-[12px] text-neutral-500'>
                  {c.detalle}
                </span>
              </span>
            </button>
          ))}
        </div>

        {clase && (
          <div>
            <p className='mb-2 text-[12px] font-semibold text-neutral-400'>
              Motivo
            </p>
            <div className='flex flex-wrap gap-1.5'>
              {MOTIVOS_POR_CLASE[clase].map((m) => (
                <button
                  key={m.value}
                  type='button'
                  aria-pressed={motivo === m.value}
                  onClick={() => setMotivo(m.value)}
                  className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${motivo === m.value
                      ? 'border-pink-500 bg-pink-500/10 text-pink-400'
                      : 'border-white/[0.07] text-neutral-400 hover:border-white/[0.18] hover:text-neutral-100'
                    }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {elegido && (
              <p className='mt-2 text-[12px] leading-relaxed text-neutral-500'>
                {elegido.descripcion}
              </p>
            )}
          </div>
        )}

        {elegido && (
          <div>
            <textarea
              rows={2}
              maxLength={NOTA_MAX}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              aria-label='Nota interna'
              placeholder={
                exigeNota
                  ? 'Explica el motivo (obligatorio)…'
                  : 'Nota interna (opcional)…'
              }
              className={`${inputClasses} resize-none`}
            />
            <div className='mt-1 flex items-center justify-between gap-3'>
              <span className='text-[11px] text-neutral-600'>
                {exigeNota && `Mínimo ${NOTA_MIN} caracteres. `}
                El motivo y la nota solo los ven los administradores.
              </span>
              <CharCounter
                value={nota}
                max={NOTA_MAX}
              />
            </div>
          </div>
        )}

        <p className='rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-[12px] leading-relaxed text-neutral-400'>
          Si tiene reportes pendientes, se cerrarán y quienes reportaron
          recibirán un correo.
        </p>

        {error && <p className='text-[12.5px] text-red-400'>{error}</p>}

        <div className='flex justify-end gap-2'>
          <button
            type='button'
            onClick={cerrar}
            disabled={eliminando}
            className='rounded-[10px] border border-white/[0.07] px-4 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-50'
          >
            Cancelar
          </button>
          <button
            type='button'
            onClick={() =>
              onEliminar({ clase, motivo, nota: notaLimpia || undefined })
            }
            disabled={!puedeEliminar || eliminando}
            className='flex items-center gap-1.5 rounded-[10px] bg-red-500 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50'
          >
            {eliminando && <i className='ti ti-loader-2 animate-spin' />}
            Eliminar
          </button>
        </div>
      </ModalBody>
    </Modal>
  );
}