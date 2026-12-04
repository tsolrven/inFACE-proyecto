import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getInitials,
  avatarColor,
  etiquetaColor,
  EstadoChip,
  ModalidadChip,
  formatFecha,
} from '@/shared/lib/matchHelpers';
import VotoProyecto from './VotoProyecto';
import ProyectoComentarios from './ProyectoComentarios';
import EntregablesProyecto from './EntregablesProyecto';
import ErrorModal from './ErrorModal';
import {
  useInteraccionesProyecto,
  useValoresProyecto,
} from '@/features/project-match/store/interaccionesStore';
import ConDescripcion from '@/shared/components/ConDescripcion';
import ShareButton from '@/shared/post/share/ShareButton';
import ReportModal from '@/shared/moderation/ReportModal';
import AvisoCuarentena from '@/shared/moderation/AvisoCuarentena';
import { useAuthStore } from '@/shared/auth/authStore';
import { esStaff } from '@/shared/auth/roles';
import { useRestriccion } from '@/shared/moderation/useRestriccion';

const ORDEN_TIPOS = [
  'Área de Interés',
  'Habilidad',
  'Metodología',
  'Tecnología',
  'Otras',
];
const LABEL_TIPOS = {
  'Área de Interés': 'Área',
  Habilidad: 'Habilidades requeridas',
  Metodología: 'Metodología del proyecto',
  Tecnología: 'Tecnología a utilizar',
  Otras: 'Otras',
};

function agruparEtiquetasPorTipo(etiquetas) {
  const porTipo = etiquetas.reduce((acc, et) => {
    const tipo = et.tipo || 'Otras';
    (acc[tipo] ||= []).push(et);
    return acc;
  }, {});

  return ORDEN_TIPOS.filter((tipo) => porTipo[tipo]?.length > 0).map((tipo) => [
    LABEL_TIPOS[tipo] || tipo,
    porTipo[tipo],
  ]);
}

function barGradient(estado) {
  if (estado === 'abierto') return 'linear-gradient(90deg,#34D399,#059669)';
  if (estado === 'en_progreso') return 'linear-gradient(90deg,#60A5FA,#2563AB)';
  return 'linear-gradient(90deg,#6B7280,#4B5563)';
}

export default function DetalleProyecto({
  proyecto,
  esCreador,
  esIntegrante,
  yaPostulado,
  fueRechazado = false,
  puedePostular,
  onVolver,
  onPostular,
  onEditar,
  onEliminar,
  onSalir,
  onVerIntegrantes,
  onVerPostulaciones,
  onVerHistorialPostulaciones,
  onEntregablesActualizados,
  esVistaExterna = false,
}) {
  const [mostrarForm, setMostrarForm] = useState(false);
  const { restringida, propsBloqueo } = useRestriccion();
  // moderación: el administrador elimina proyectos ajenos (el backend lo permite
  // a esStaff en eliminarProyecto)
  const esModerador = useAuthStore((s) => esStaff(s.usuario?.rol));
  // Reportar: no al propio proyecto ni el moderador (mismo criterio que
  // usePostMenuItems en el resto de la plataforma)
  const puedeReportar = !esCreador && !esModerador;
  const [reportando, setReportando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const { comentarios_count: totalComentarios } = useValoresProyecto(proyecto);
  const actualizarInteracciones = useInteraccionesProyecto((s) => s.actualizar);

  const av = avatarColor(proyecto.creador?.id);
  const cupos = proyecto.maximo_integrantes
    ? Math.max(proyecto.maximo_integrantes - proyecto.total_integrantes, 0)
    : null;

  const puedeMostrarAccion =
    puedePostular && !esCreador && !esIntegrante && !yaPostulado && !enviado;

  async function handleEnviar(e) {
    e.preventDefault();
    const texto = mensaje.trim();
    if (texto.length < 10) {
      setError(
        'Cuéntale al creador por qué quieres unirte (mínimo 10 caracteres)',
      );
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await onPostular(proyecto.id, texto);
      setEnviado(true);
      setMostrarForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className='mx-auto max-w-[720px]'>
      <button
        onClick={onVolver}
        className='mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-neutral-400 transition hover:text-neutral-100'
      >
        <i className='ti ti-arrow-left text-[15px]' /> Volver
      </button>

      <div className='overflow-hidden rounded-2xl border border-white/[0.06] bg-[#1E1E24]'>
        <div
          className='h-1'
          style={{ background: barGradient(proyecto.estado) }}
        />

        <div className='p-4 sm:p-6'>
          <div className='mb-1 flex flex-wrap items-start justify-between gap-3'>
            <h1 className='text-[19px] font-bold leading-snug text-neutral-100'>
              {proyecto.titulo}
            </h1>
            <div className='flex flex-wrap items-center gap-2'>
              <ShareButton
                path={`/match-proyectos?proyecto=${proyecto.id}`}
                titulo={proyecto.titulo}
                className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3 py-1.5 text-[12px] font-medium text-neutral-400 transition hover:text-neutral-100'
              />
              {puedeReportar && (
                <button
                  type='button'
                  onClick={() => setReportando(true)}
                  className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3 py-1.5 text-[12px] font-medium text-neutral-400 transition hover:border-red-500/30 hover:text-red-400'
                >
                  <i className='ti ti-flag text-[14px]' /> Reportar
                </button>
              )}
            </div>
          </div>

          {reportando && (
            <ReportModal
              open
              onClose={() => setReportando(false)}
              tipoContenido='proyecto'
              contenidoId={proyecto.id}
            />
          )}
          {proyecto.en_cuarentena && <AvisoCuarentena />}

          <div className='mb-4 flex flex-wrap items-center gap-2'>
            <EstadoChip estado={proyecto.estado} />
            <ModalidadChip modalidad={proyecto.modalidad} />
            {esCreador && (
              <span className='rounded-full border border-pink-500/30 bg-pink-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-pink-500'>
                Eres el creador
              </span>
            )}
            {esIntegrante && !esCreador && (
              <span className='rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400'>
                Ya eres integrante
              </span>
            )}
          </div>

          <Link
            to={`/perfil/usuario/${proyecto.creador?.nombre_usuario}`}
            replace={esVistaExterna}
            className='mb-4 flex items-center gap-2.5 transition hover:opacity-80'
          >
            <div
              className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${av.bg} ${av.text}`}
            >
              {getInitials(proyecto.creador?.nombre_usuario)}
            </div>
            <div className='text-[12.5px] text-neutral-400'>
              Creado por{' '}
              <strong className='text-neutral-100 underline-offset-2 hover:underline'>
                {proyecto.creador?.nombre_usuario}
              </strong>
              {proyecto.creador?.carrera && (
                <> · {proyecto.creador.carrera.nombre}</>
              )}
              {' · '}
              {formatFecha(proyecto.fecha_creacion)}
            </div>
          </Link>

          <p className='mb-4 whitespace-pre-line text-[13px] leading-relaxed text-neutral-300'>
            {proyecto.descripcion}
          </p>

          {proyecto.etiquetas?.length > 0 && (
            <div className='mb-4 flex flex-col gap-3'>
              {agruparEtiquetasPorTipo(proyecto.etiquetas).map(
                ([etiqueta_tipo, etiquetas]) => (
                  <div key={etiqueta_tipo}>
                    <div className='mb-1.5 text-[10px] font-bold uppercase tracking-wide text-neutral-600'>
                      {etiqueta_tipo}
                    </div>
                    <div className='flex flex-wrap gap-1.5'>
                      {etiquetas.map((et) => {
                        const c = etiquetaColor(et.nombre);
                        return (
                          <ConDescripcion
                            key={et.id}
                            nombre={et.nombre}
                            descripcion={et.descripcion}
                          >
                            <span
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${c.bg} ${c.text} ${c.border}`}
                            >
                              {et.nombre}
                            </span>
                          </ConDescripcion>
                        );
                      })}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          <div className='mb-4 flex flex-wrap gap-2 rounded-[10px] bg-[#2A2A32] px-2.5 py-2 sm:gap-3 sm:px-3.5 sm:py-2.5'>
            <div className='flex flex-1 items-center gap-1.5 sm:gap-2.5'>
              <i className='ti ti-armchair text-base text-pink-500 sm:text-xl' />
              <div>
                <div className='text-[14px] font-bold leading-none text-neutral-100 sm:text-[16px]'>
                  {cupos !== null ? cupos : '∞'}
                </div>
                <div className='mt-0.5 text-[9.5px] text-neutral-500 sm:text-[10px]'>
                  Cupos disponibles
                </div>
              </div>
            </div>
            <button
              onClick={onVerIntegrantes}
              className='flex flex-1 items-center gap-1.5 rounded-[8px] px-1 py-1 text-left transition hover:bg-white/[0.05] sm:gap-2.5 sm:px-1.5'
            >
              <i className='ti ti-users text-base text-pink-500 sm:text-xl' />
              <div>
                <div className='text-[14px] font-bold leading-none text-neutral-100 sm:text-[16px]'>
                  {proyecto.total_integrantes}
                </div>
                <div className='mt-0.5 text-[9.5px] text-neutral-500 sm:text-[10px]'>
                  Integrantes
                </div>
              </div>
            </button>
            {esCreador ? (
              <button
                onClick={onVerHistorialPostulaciones}
                className='flex flex-1 items-center gap-1.5 rounded-[8px] px-1 py-1 text-left transition hover:bg-white/[0.05] sm:gap-2.5 sm:px-1.5'
              >
                <i className='ti ti-inbox text-base text-pink-500 sm:text-xl' />
                <div>
                  <div className='text-[14px] font-bold leading-none text-neutral-100 sm:text-[16px]'>
                    {proyecto.total_postulaciones_historico ??
                      proyecto.total_postulaciones}
                  </div>
                  <div className='mt-0.5 text-[9.5px] text-neutral-500 sm:text-[10px]'>
                    Total Postulaciones
                  </div>
                </div>
              </button>
            ) : (
              <div className='flex flex-1 items-center gap-1.5 sm:gap-2.5'>
                <i className='ti ti-inbox text-base text-pink-500 sm:text-xl' />
                <div>
                  <div className='text-[14px] font-bold leading-none text-neutral-100 sm:text-[16px]'>
                    {proyecto.total_postulaciones_historico ??
                      proyecto.total_postulaciones}
                  </div>
                  <div className='mt-0.5 text-[9.5px] text-neutral-500 sm:text-[10px]'>
                    Total Postulaciones
                  </div>
                </div>
              </div>
            )}
          </div>

          {(proyecto.fecha_inicio || proyecto.fecha_fin) && (
            <div className='mb-4 flex gap-4 text-[12px] text-neutral-500'>
              {proyecto.fecha_inicio && (
                <span>
                  <i className='ti ti-calendar-event mr-1' />
                  Inicio: {formatFecha(proyecto.fecha_inicio)}
                </span>
              )}
              {proyecto.fecha_fin && (
                <span>
                  <i className='ti ti-calendar-due mr-1' />
                  Fin: {formatFecha(proyecto.fecha_fin)}
                </span>
              )}
            </div>
          )}

          <div className='mb-4'>
            <div className='mb-1.5 text-[11px] font-medium text-neutral-500'>
              Equipo actual
            </div>
            <div className='flex flex-wrap gap-2'>
              {proyecto.creador && (
                <Link
                  to={`/perfil/usuario/${proyecto.creador.nombre_usuario}`}
                  replace={esVistaExterna}
                  className='flex items-center gap-1.5 rounded-full border border-pink-500/25 bg-pink-500/[0.08] py-1 pl-1 pr-3 transition hover:border-pink-500/40'
                >
                  <div
                    className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${avatarColor(proyecto.creador.id).bg} ${avatarColor(proyecto.creador.id).text}`}
                  >
                    {getInitials(proyecto.creador.nombre_usuario)}
                  </div>
                  <span className='inline-flex items-center gap-1 text-[11.5px] text-neutral-200'>
                    {proyecto.creador.nombre_usuario}
                    <i
                      title='Creador del proyecto'
                      className='ti ti-crown text-[12px] text-amber-400'
                    />
                  </span>
                </Link>
              )}
              {proyecto.integrantes?.map((i) => {
                const iav = avatarColor(i.usuario_id);
                return (
                  <Link
                    key={i.usuario_id}
                    to={`/perfil/usuario/${i.nombre_usuario}`}
                    replace={esVistaExterna}
                    className='flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#232329] py-1 pl-1 pr-3 transition hover:border-white/[0.16]'
                  >
                    <div
                      className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${iav.bg} ${iav.text}`}
                    >
                      {getInitials(i.nombre_usuario)}
                    </div>
                    <span className='text-[11.5px] text-neutral-300'>
                      {i.nombre_usuario}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {proyecto.estado === 'cerrado' && (
            <EntregablesProyecto
              proyecto={proyecto}
              esCreador={esCreador}
              onActualizado={onEntregablesActualizados}
            />
          )}

          <div className='border-t border-white/[0.07] pt-4'>
            {enviado && proyecto.fui_expulsado && (
              <div className='flex items-center gap-2.5 rounded-[10px] bg-amber-400/[0.08] px-3.5 py-2.5 text-[12.5px] text-amber-400'>
                <i className='ti ti-alert-triangle text-base' />
                Tu postulación fue enviada, pero recuerda que fuiste expulsado
                de este proyecto anteriormente.
              </div>
            )}

            {enviado && !proyecto.fui_expulsado && (
              <div className='flex items-center gap-2.5 rounded-[10px] bg-emerald-400/[0.08] px-3.5 py-2.5 text-[12.5px] text-emerald-400'>
                <i className='ti ti-circle-check text-base' />
                ¡Postulación enviada! Puedes verla en "Mis postulaciones".
              </div>
            )}

            {!enviado && yaPostulado && !esIntegrante && (
              <div className='flex items-center gap-2.5 rounded-[10px] bg-[#2A2A32] px-3.5 py-2.5 text-[12.5px] text-neutral-400'>
                <i className='ti ti-clock text-amber-400' />
                Ya tienes una postulación activa en este proyecto.
              </div>
            )}

            {esCreador && (
              <div className='flex flex-wrap gap-2'>
                <button
                  onClick={onEditar}
                  className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3.5 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:text-neutral-100'
                  {...propsBloqueo}
                >
                  <i className='ti ti-pencil text-[14px]' /> Editar
                </button>
                <button
                  onClick={onVerIntegrantes}
                  className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3.5 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:text-neutral-100'
                >
                  <i className='ti ti-users text-[14px]' /> Integrantes
                </button>
                <button
                  onClick={onEliminar}
                  className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3.5 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:border-red-500/30 hover:text-red-400'
                >
                  <i className='ti ti-trash text-[14px]' /> Eliminar
                </button>
                <button
                  onClick={onVerPostulaciones}
                  className='ml-auto inline-flex items-center gap-1.5 rounded-[10px] bg-pink-500 px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:bg-pink-600'
                >
                  <i className='ti ti-inbox text-[14px]' /> Ver postulaciones
                  {proyecto.total_postulaciones > 0 && (
                    <span className='rounded-full bg-white/20 px-1.5 py-px text-[10px]'>
                      {proyecto.total_postulaciones}
                    </span>
                  )}
                </button>
              </div>
            )}

            {!esCreador && esModerador && onEliminar && (
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <button
                  onClick={onEliminar}
                  className='inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.07] px-3.5 py-2 text-[12.5px] font-medium text-neutral-400 transition hover:border-red-500/30 hover:text-red-400'
                >
                  <i className='ti ti-trash text-[14px]' /> Eliminar (moderación)
                </button>
                {puedeMostrarAccion && !mostrarForm && (
                  <button
                    onClick={() => setMostrarForm(true)}
                    className='ml-auto inline-flex items-center gap-1.5 rounded-[10px] bg-pink-500 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-pink-600'
                    {...propsBloqueo}
                  >
                    <i className='ti ti-send text-[14px]' />{' '}
                    {fueRechazado
                      ? 'Postularme de nuevo'
                      : 'Postularme a este proyecto'}
                  </button>
                )}
              </div>
            )}

            {esIntegrante && !esCreador && !enviado && (
              <div className='flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-emerald-400/[0.08] px-3.5 py-2.5 text-[12.5px] text-emerald-400'>
                <span className='flex items-center gap-2.5'>
                  <i className='ti ti-circle-check text-base' />
                  Ya formas parte de este equipo.
                </span>
                {onSalir && (
                  <button
                    type='button'
                    onClick={onSalir}
                    className='inline-flex items-center gap-1.5 rounded-[9px] border border-red-500/30 px-3 py-1.5 text-[12px] font-medium text-red-400 transition hover:bg-red-500/10'
                  >
                    <i className='ti ti-door-exit text-[14px]' /> Salirme del
                    proyecto
                  </button>
                )}
              </div>
            )}

            {fueRechazado &&
              !yaPostulado &&
              !esIntegrante &&
              !esCreador &&
              !enviado && (
                <div className='flex items-start gap-2.5 rounded-[10px] bg-red-500/[0.07] px-3.5 py-2.5 text-[12.5px] text-red-400'>
                  <i className='ti ti-circle-x mt-px text-base' />
                  <span>
                    Tu postulación anterior fue rechazada por el creador.
                    {puedePostular
                      ? ' Si quieres, puedes volver a postularte.'
                      : ''}
                  </span>
                </div>
              )}

            {proyecto.fui_expulsado &&
              !esIntegrante &&
              !esCreador &&
              !enviado && (
                <div className='flex items-center gap-2.5 rounded-[10px] bg-red-500/[0.06] px-3.5 py-2.5 text-[12.5px] text-red-400'>
                  <i className='ti ti-user-x text-base' />
                  Fuiste expulsado de este equipo.
                </div>
              )}

            {!puedePostular &&
              !esCreador &&
              !esIntegrante &&
              !yaPostulado &&
              !enviado && (
                <p className='flex items-center gap-1.5 text-[12.5px] text-neutral-500'>
                  <i className='ti ti-lock' />
                  Este proyecto no está aceptando postulaciones por ahora.
                </p>
              )}

            {puedeMostrarAccion &&
              !mostrarForm &&
              !(esModerador && !esCreador && onEliminar) && (
                <div className='flex justify-end'>
                  <button
                    onClick={() => setMostrarForm(true)}
                    className='inline-flex items-center gap-1.5 rounded-[10px] bg-pink-500 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-pink-600'
                    {...propsBloqueo}
                  >
                    <i className='ti ti-send text-[14px]' />{' '}
                    {fueRechazado
                      ? 'Postularme de nuevo'
                      : 'Postularme a este proyecto'}
                  </button>
                </div>
              )}

            {puedeMostrarAccion && mostrarForm && (
              <form
                onSubmit={handleEnviar}
                className='flex flex-col gap-2.5'
              >
                <ErrorModal
                  errores={error}
                  onClose={() => setError(null)}
                />
                <label className='text-[11px] font-medium text-neutral-500'>
                  Cuéntale al creador por qué te gustaría unirte
                </label>
                <textarea
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  rows={4}
                  placeholder='Ej: Tengo experiencia en React y me interesa aportar en el frontend...'
                  className='w-full resize-none rounded-[10px] border border-white/[0.07] bg-[#1E1E24] px-3.5 py-2.5 text-[13px] text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-pink-500/50'
                />
                <div className='flex justify-end gap-2'>
                  <button
                    type='button'
                    onClick={() => {
                      setMostrarForm(false);
                      setError(null);
                    }}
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
                    {enviando ? 'Enviando…' : 'Enviar postulación'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className='mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11.5px] text-neutral-500'>
            <VotoProyecto proyecto={proyecto} />
            <a
              href='#comentarios-proyecto'
              className='flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 transition-colors hover:bg-white/[0.1] hover:text-neutral-200'
            >
              <i className='ti ti-message-circle-2 text-[13px]' />{' '}
              {totalComentarios}
            </a>
          </div>
        </div>

        <div id='comentarios-proyecto'>
          <ProyectoComentarios
            key={proyecto.id}
            proyectoId={proyecto.id}
            total={totalComentarios}
            onConteoCambio={(n) =>
              actualizarInteracciones(proyecto.id, { comentarios_count: n })
            }
          />
        </div>
      </div>
    </div>
  );
}