import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatearTiempoRelativo } from '@/shared/lib/formatRelativeTime';
import ChipsAutor from '@/shared/post/ChipsAutor';
import ReportModal from '@/shared/moderation/ReportModal';
import EliminarModeracionModal from '@/shared/moderation/EliminarModeracionModal';
import { useAuthStore } from '@/shared/auth/authStore';
import { puedeEditar } from '@/shared/auth/roles';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import CommentActions from '@/shared/post/comments/CommentActions';
import CommentComposer from '@/shared/post/comments/CommentComposer';
import { useAutorDestacado } from '@/shared/post/comments/autorDestacado';
import { COMENTARIO_MAX_NIVEL } from '@/shared/post/comments/constants';
import GaleriaImagenes from '@/shared/post/images/GaleriaImagenes';
import Mascota from '@/shared/mascota/Mascota';

// Desde esta profundidad (0 = raíz) las respuestas arrancan tras "Ver N respuestas".
const PROFUNDIDAD_RESPUESTAS_OCULTAS = 2;

const textoRespuestas = (n) => `${n} ${n === 1 ? 'respuesta' : 'respuestas'}`;

export default function CommentItem({
  comentario,
  acciones,
  profundidad = 0,
  maxIndent,
  onEnfocar,
  resaltadoId = null,
}) {
  const destacado = useAutorDestacado();
  const usuario = useAuthStore((s) => s.usuario);
  // comentario ajeno: se elimina por moderación y pide el motivo
  const esAutor = puedeEditar(usuario, comentario.autor?.id);
  const [colapsado, setColapsado] = useState(false);
  const [mostrarRespuestas, setMostrarRespuestas] = useState(
    profundidad < PROFUNDIDAD_RESPUESTAS_OCULTAS,
  );
  const [respondiendo, setRespondiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [reportando, setReportando] = useState(false);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);

  const respuestas = comentario.respuestas ?? [];
  const totalRespuestas = comentario.respuestas_count ?? 0;
  const faltan = Math.max(0, totalRespuestas - respuestas.length);
  const hayMasPorCargar = faltan > 0 && comentario.cursor_respuestas !== null;
  const alLimite = profundidad + 1 >= maxIndent;
  const hijosVisibles = mostrarRespuestas && !alLimite && respuestas.length > 0;

  // reportado por quien mira, o en cuarentena: se trata igual que uno
  // eliminado (sin autor, contenido ni acciones), solo cambia el aviso
  const oculto = !!comentario.oculto_por_reporte;
  const enCuarentena = !!comentario.en_cuarentena;
  const eliminado = comentario.eliminado || oculto || enCuarentena;
  const nombre = comentario.autor?.nombre_usuario;
  const tieneToggle = !eliminado || totalRespuestas > 0;

  function cargarMasRespuestas() {
    acciones.masRespuestas.mutate({
      comentarioId: comentario.id,
      cursor: comentario.cursor_respuestas ?? undefined,
    });
  }

  function handleVerRespuestas() {
    setMostrarRespuestas(true);
    if (respuestas.length === 0) cargarMasRespuestas();
  }

  function enviarRespuesta(texto, { imagen }) {
    return acciones.crear
      .mutateAsync({ contenido: texto, padre_id: comentario.id, imagen })
      .then(() => {
        setRespondiendo(false);
        setMostrarRespuestas(true);
      });
  }

  function guardarEdicion(texto, { quitarImagen }) {
    return acciones.editar
      .mutateAsync({
        id: comentario.id,
        contenido: texto,
        quitar_imagen: quitarImagen,
      })
      .then(() => setEditando(false));
  }

  // sin argumento: lo propio. Con { clase, motivo, nota }: moderación
  function confirmarEliminar(moderacion = null) {
    acciones.eliminar.mutate({ id: comentario.id, moderacion }, {
      onSuccess: () => setConfirmandoEliminar(false),
    });
  }

  return (
    <div
      data-comentario-id={comentario.id}
      className={`-m-1.5 flex gap-2.5 rounded-lg p-1.5 transition-[background-color,box-shadow] duration-700 ${comentario.id === resaltadoId
        ? 'bg-pink-500/[0.08] ring-1 ring-pink-500/40'
        : ''
        }`}
    >
      <div className='flex w-[26px] flex-shrink-0 flex-col items-center'>
        {eliminado ? (
          <div className='flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#2A2A32] text-[10px] font-semibold text-neutral-700'>
            --
          </div>
        ) : (
          <Link
            to={`/perfil/usuario/${nombre}`}
            aria-label={`Perfil de u/${nombre}`}
            className='flex h-[26px] w-[26px] items-center justify-center overflow-hidden rounded-full border border-pink-500/30 bg-pink-500/10 transition hover:opacity-80'
          >
            <Mascota
              cara
              avatar={comentario.autor?.avatar}
              carrera={comentario.autor?.carrera}
              className='h-full w-full'
            />
          </Link>
        )}

        {hijosVisibles && !colapsado && (
          <button
            type='button'
            onClick={() => setColapsado(true)}
            aria-label='Colapsar hilo'
            className='group mt-1 flex w-4 flex-1 cursor-pointer justify-center'
          >
            <span className='w-px bg-white/[0.08] transition-colors group-hover:bg-white/30' />
          </button>
        )}
      </div>

      <div className='min-w-0 flex-1'>
        <div className='mb-1 flex items-start gap-1.5 text-xs'>
          {/* los chips pasan a otra línea si no caben; el botón queda arriba */}
          <div className='flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1'>
            {!eliminado && (
              <Link
                to={`/perfil/usuario/${nombre}`}
                className='font-semibold text-neutral-400 transition hover:text-neutral-100 hover:underline'
              >
                u/{nombre}
              </Link>
            )}
            {!eliminado && <ChipsAutor autor={comentario.autor} />}
            {!eliminado &&
              destacado &&
              comentario.autor?.id === destacado.autorId && (
                <span className='inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-300'>
                  <i className='ti ti-user-check text-[11px]' />
                  {destacado.etiqueta}
                </span>
              )}
            <span className='text-neutral-600'>
              {formatearTiempoRelativo(comentario.creado_en)}
            </span>
            {!eliminado && comentario.editado_en && (
              <span className='text-neutral-700'>
                · editado {formatearTiempoRelativo(comentario.editado_en)}
              </span>
            )}
          </div>
          {tieneToggle && (
            <button
              type='button'
              onClick={() => setColapsado((c) => !c)}
              aria-expanded={!colapsado}
              aria-label={
                colapsado ? 'Expandir comentario' : 'Colapsar comentario'
              }
              className='flex flex-shrink-0 items-center text-[14px] text-neutral-700 transition-colors hover:text-neutral-300'
            >
              <i
                className={`ti ${colapsado ? 'ti-circle-plus' : 'ti-circle-minus'}`}
              />
            </button>
          )}
        </div>

        {colapsado ? (
          totalRespuestas > 0 && (
            <p className='text-[11.5px] text-neutral-600'>
              {totalRespuestas === 1
                ? '1 respuesta oculta'
                : `${totalRespuestas} respuestas ocultas`}
            </p>
          )
        ) : (
          <>
            {eliminado && (
              <p className='mb-1.5 text-[13px] italic leading-relaxed text-neutral-600'>
                {oculto
                  ? 'Reportaste este comentario, así que lo ocultamos para ti.'
                  : enCuarentena
                    ? 'Comentario oculto mientras moderación lo revisa.'
                    : comentario.eliminado_por === 'moderacion'
                      ? 'Comentario eliminado por moderación'
                      : 'Comentario eliminado por el usuario'}
              </p>
            )}

            {!eliminado && editando && (
              <div className='mb-1.5'>
                <CommentComposer
                  initialValue={comentario.contenido}
                  imagenInicial={comentario.imagen ?? null}
                  edicion
                  submitLabel='Guardar'
                  rows={2}
                  autoFocus
                  pending={acciones.editar.isPending}
                  onSubmit={guardarEdicion}
                  onCancel={() => setEditando(false)}
                />
              </div>
            )}

            {!eliminado && !editando && (
              <>
                {comentario.contenido && (
                  <p className='mb-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-100'>
                    {comentario.contenido}
                  </p>
                )}
                {comentario.imagen && (
                  <div className='mb-1.5 w-[200px]'>
                    <GaleriaImagenes archivos={[comentario.imagen]} />
                  </div>
                )}
                {comentario.oculto_para_otros && (
                  <p className='mb-1.5 flex items-center gap-1 text-[11.5px] text-orange-400'>
                    <i className='ti ti-eye-off' />
                    Oculto para la comunidad mientras moderación lo revisa.
                  </p>
                )}
                <CommentActions
                  comentario={comentario}
                  acciones={acciones}
                  puedeResponder={comentario.nivel < COMENTARIO_MAX_NIVEL}
                  onResponder={() => setRespondiendo((r) => !r)}
                  onEditar={() => setEditando(true)}
                  onEliminar={() => setConfirmandoEliminar(true)}
                  onReportar={() => setReportando(true)}
                />
              </>
            )}

            {respondiendo && (
              <div className='mt-2'>
                <CommentComposer
                  placeholder='Escribe tu respuesta...'
                  submitLabel='Responder'
                  rows={2}
                  autoFocus
                  pending={acciones.crear.isPending}
                  onSubmit={enviarRespuesta}
                  onCancel={() => setRespondiendo(false)}
                />
              </div>
            )}

            {hijosVisibles && (
              <div className='mt-3 flex flex-col gap-3'>
                {respuestas.map((respuesta) => (
                  <CommentItem
                    key={respuesta.id}
                    comentario={respuesta}
                    acciones={acciones}
                    profundidad={profundidad + 1}
                    maxIndent={maxIndent}
                    onEnfocar={onEnfocar}
                    resaltadoId={resaltadoId}
                  />
                ))}
              </div>
            )}

            {alLimite && totalRespuestas > 0 && (
              <button
                type='button'
                onClick={() => onEnfocar(comentario.id)}
                className='mt-2 text-[11.5px] font-medium text-blue-400 hover:underline'
              >
                Continuar este hilo →
              </button>
            )}

            {!alLimite && !mostrarRespuestas && totalRespuestas > 0 && (
              <button
                type='button'
                onClick={handleVerRespuestas}
                disabled={acciones.masRespuestas.isPending}
                className='mt-2 flex items-center gap-1 text-[11.5px] font-medium text-blue-400 hover:underline disabled:opacity-50'
              >
                <i className='ti ti-corner-down-right' /> Ver{' '}
                {textoRespuestas(totalRespuestas)}
              </button>
            )}

            {!alLimite && mostrarRespuestas && hayMasPorCargar && (
              <button
                type='button'
                onClick={cargarMasRespuestas}
                disabled={acciones.masRespuestas.isPending}
                className='mt-2 flex items-center gap-1 text-[11.5px] font-medium text-blue-400 hover:underline disabled:opacity-50'
              >
                <i className='ti ti-corner-down-right' />
                {acciones.masRespuestas.isPending
                  ? 'Cargando...'
                  : `Ver ${respuestas.length > 0 ? 'más ' : ''}${textoRespuestas(faltan)}`}
              </button>
            )}
          </>
        )}

        {reportando && (
          <ReportModal
            open
            onClose={() => setReportando(false)}
            tipoContenido='comentario'
            contenidoId={comentario.id}
          />
        )}

        {confirmandoEliminar && !esAutor && (
          <EliminarModeracionModal
            nombre='comentario'
            mensaje='Esta acción no se puede deshacer. Quedará como eliminado por moderación y sus respuestas se conservan.'
            eliminando={acciones.eliminar.isPending}
            onEliminar={confirmarEliminar}
            onCancelar={() => setConfirmandoEliminar(false)}
          />
        )}

        {confirmandoEliminar && esAutor && (
          <ConfirmDialog
            open
            title='Eliminar comentario'
            message={
              totalRespuestas > 0
                ? 'Este comentario tiene respuestas, así que quedará como "eliminado" y se borrará su contenido.'
                : 'Esta acción no se puede deshacer.'
            }
            confirmLabel='Eliminar'
            danger
            loading={acciones.eliminar.isPending}
            onConfirm={() => confirmarEliminar()}
            onCancel={() => setConfirmandoEliminar(false)}
          />
        )}
      </div>
    </div>
  );
}