import { useState } from 'react';
import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import { useRestriccion } from '@/shared/moderation/useRestriccion';
import EtiquetasPicker from '@/shared/components/EtiquetasPicker';
import ErrorModal from './ErrorModal';

const MAXIMO_INTEGRANTES = 50;

const MODALIDAD_COLORES = {
  presencial: 'border-sky-400/25 bg-sky-400/10 text-sky-400',
  remoto: 'border-purple-400/25 bg-purple-400/10 text-purple-400',
  hibrido: 'border-teal-400/25 bg-teal-400/10 text-teal-400',
};

const MODALIDADES = [
  { value: 'remoto', label: 'Remoto', icon: 'ti-world' },
  { value: 'presencial', label: 'Presencial', icon: 'ti-building' },
  { value: 'hibrido', label: 'Híbrido', icon: 'ti-arrows-shuffle' },
];

function toInputDate(fecha) {
  if (!fecha) return '';
  return new Date(fecha).toISOString().slice(0, 10);
}

export default function ProyectoFormModal({
  proyecto,
  onClose,
  onSubmit,
  onEntregables,
}) {
  const esEdicion = Boolean(proyecto);
  const { restringida, propsBloqueo } = useRestriccion();

  const [form, setForm] = useState({
    titulo_proyecto: proyecto?.titulo || '',
    descripcion_proyecto: proyecto?.descripcion || '',
    modalidad_proyecto: proyecto?.modalidad || 'remoto',
    maximo_integrantes: proyecto?.maximo_integrantes || '',
    fecha_inicio: toInputDate(proyecto?.fecha_inicio),
    fecha_fin: toInputDate(proyecto?.fecha_fin),
  });
  const [errores, setErrores] = useState([]);
  const [enviando, setEnviando] = useState(false);

  const [etiquetaIds, setEtiquetaIds] = useState(() =>
    (proyecto?.etiquetas || []).map((et) => et.id),
  );

  function validar() {
    const errs = [];
    const titulo = form.titulo_proyecto.trim();
    const desc = form.descripcion_proyecto.trim();

    if (!titulo) errs.push('El título del proyecto es obligatorio');
    else if (titulo.length < 5)
      errs.push('El título debe tener al menos 5 caracteres');
    else if (titulo.length > 200)
      errs.push('El título no puede superar los 200 caracteres');

    if (!desc) errs.push('La descripción del proyecto es obligatoria');
    else if (desc.length < 20)
      errs.push('La descripción debe tener al menos 20 caracteres');

    if (!form.modalidad_proyecto) errs.push('La modalidad es obligatoria');

    if (etiquetaIds.length === 0)
      errs.push('Debes elegir al menos una etiqueta para el proyecto');

    if (form.maximo_integrantes === '') {
      errs.push('El máximo de integrantes es obligatorio');
    } else if (
      !Number.isInteger(Number(form.maximo_integrantes)) ||
      Number(form.maximo_integrantes) < 2
    ) {
      errs.push(
        'El máximo de integrantes debe ser un número entero mayor o igual a 2',
      );
    } else if (Number(form.maximo_integrantes) > MAXIMO_INTEGRANTES) {
      errs.push(
        `El máximo de integrantes no puede superar ${MAXIMO_INTEGRANTES}`,
      );
    }

    if (
      form.fecha_inicio &&
      form.fecha_fin &&
      new Date(form.fecha_inicio) >= new Date(form.fecha_fin)
    ) {
      errs.push('La fecha de inicio debe ser anterior a la fecha de fin');
    }

    if (!esEdicion && form.fecha_inicio) {
      const hoyStr = new Date().toLocaleDateString('en-CA');
      if (form.fecha_inicio <= hoyStr) {
        errs.push(
          'La fecha de inicio no puede ser hoy ni una fecha pasada: elige una fecha futura para tu proyecto',
        );
      }
    }

    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validar();
    if (errs.length > 0) {
      setErrores(errs);
      return;
    }
    setErrores([]);
    setEnviando(true);
    try {
      await onSubmit({
        titulo_proyecto: form.titulo_proyecto.trim(),
        descripcion_proyecto: form.descripcion_proyecto.trim(),
        modalidad_proyecto: form.modalidad_proyecto,
        maximo_integrantes:
          form.maximo_integrantes === ''
            ? null
            : Number(form.maximo_integrantes),
        fecha_inicio: form.fecha_inicio || null,
        fecha_fin: form.fecha_fin || null,
        etiqueta_ids: etiquetaIds,
      });
    } catch (err) {
      setErrores(err.details?.length ? err.details : [err.message]);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth='820px'
    >
      <ModalHeader
        title={esEdicion ? 'Editar proyecto' : 'Crear proyecto'}
        onClose={onClose}
      />
      <ModalBody>
        <form
          onSubmit={handleSubmit}
          className='flex flex-col gap-4'
        >

          <div>
            <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
              Título del proyecto
            </label>
            <input
              type='text'
              value={form.titulo_proyecto}
              onChange={(e) =>
                setForm((f) => ({ ...f, titulo_proyecto: e.target.value }))
              }
              placeholder='Ej: Sistema de gestión académica FACE'
              className='w-full rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-pink-500/50'
            />
          </div>

          <div>
            <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
              Descripción
            </label>
            <textarea
              value={form.descripcion_proyecto}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  descripcion_proyecto: e.target.value,
                }))
              }
              placeholder='Describe el objetivo del proyecto, qué buscas construir y qué perfiles necesitas...'
              rows={4}
              className='w-full resize-none rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-pink-500/50'
            />
          </div>

          <div>
            <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
              Modalidad
            </label>
            <div className='flex flex-wrap gap-2'>
              {MODALIDADES.map((m) => (
                <button
                  type='button'
                  key={m.value}
                  onClick={() =>
                    setForm((f) => ({ ...f, modalidad_proyecto: m.value }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${form.modalidad_proyecto === m.value
                    ? MODALIDAD_COLORES[m.value]
                    : 'border-white/[0.07] text-neutral-400 hover:text-neutral-100'
                    }`}
                >
                  <i className={`ti ${m.icon} text-[13px]`} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
              Etiquetas del proyecto *
            </label>
            <EtiquetasPicker
              selectedIds={etiquetaIds}
              onChange={setEtiquetaIds}
              max={10}
              emptyHint='Elige de 1 a 10 etiquetas que describan lo que necesita tu proyecto.'
            />
          </div>

          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
                Máximo de integrantes *
              </label>
              <input
                type='number'
                min={2}
                max={MAXIMO_INTEGRANTES}
                value={form.maximo_integrantes}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    maximo_integrantes: e.target.value,
                  }))
                }
                placeholder={`Entre 2 y ${MAXIMO_INTEGRANTES}`}
                required
                className='w-full rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-pink-500/50'
              />
            </div>
            <div />
          </div>

          <div className='grid grid-cols-2 gap-3'>
            <div>
              <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
                Fecha de inicio
              </label>
              <input
                type='date'
                value={form.fecha_inicio}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fecha_inicio: e.target.value }))
                }
                className='w-full rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition focus:border-pink-500/50 [color-scheme:dark]'
              />
            </div>
            <div>
              <label className='mb-1.5 block text-[11px] font-medium text-neutral-500'>
                Fecha de fin
              </label>
              <input
                type='date'
                value={form.fecha_fin}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fecha_fin: e.target.value }))
                }
                className='w-full rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition focus:border-pink-500/50 [color-scheme:dark]'
              />
            </div>
          </div>

          {esEdicion && proyecto.estado === 'cerrado' && onEntregables && (
            <button
              type='button'
              onClick={onEntregables}
              className='group flex w-full items-center gap-3 rounded-xl border border-pink-500/30 bg-gradient-to-r from-pink-500/[0.12] via-pink-500/[0.05] to-transparent px-3.5 py-3 text-left transition hover:border-pink-500/50'
            >
              <div className='flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[11px] bg-pink-500/15 text-pink-400'>
                <i className='ti ti-trophy text-[20px]' />
              </div>
              <div className='min-w-0 flex-1'>
                <div className='text-[13px] font-bold text-neutral-100'>
                  Trabajo final
                </div>
                <div className='text-[11.5px] leading-relaxed text-neutral-400'>
                  Añade o cambia el informe (PDF), video de YouTube, GitHub y
                  LinkedIn.
                </div>
              </div>
              <i className='ti ti-arrow-right text-[17px] text-pink-400 transition group-hover:translate-x-0.5' />
            </button>
          )}

          <div className='mt-2 flex justify-end gap-2 border-t border-white/[0.07] pt-4'>
            <button
              type='button'
              onClick={onClose}
              className='rounded-[10px] border border-white/[0.07] px-4 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:text-neutral-100'
            >
              Cancelar
            </button>
            <button
              type='submit'
              disabled={!restringida && enviando}
              className='rounded-[10px] bg-pink-500 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-pink-600 disabled:opacity-50'
              {...propsBloqueo}
            >
              {enviando
                ? 'Guardando…'
                : esEdicion
                  ? 'Guardar cambios'
                  : 'Crear proyecto'}
            </button>
          </div>
        </form>
      </ModalBody>
      <ErrorModal
        errores={errores}
        onClose={() => setErrores([])}
      />
    </Modal>
  );
}