import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/shared/auth/authStore';
import { obtenerPerfilPublico } from '@/shared/api/perfil.api';
import { listarProyectos } from '@/features/project-match';
import { etiquetaColor } from '@/shared/lib/matchHelpers';
import Mascota from '@/shared/mascota/Mascota';
import { NombrePerfil, InsigniasPerfil } from '@/shared/mascota/Insignias';
import PerfilTabs from '@/features/profile/components/PerfilTabs';
import ConDescripcion from '@/shared/components/ConDescripcion';
// TODO(Silvana): importar aquí su servicio, ej:
// import { listarApuntesDeUsuario, listarRespuestasDeUsuario } from '../services/apunte';;

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function formatMesAnio(fecha) {
  if (!fecha) return null;
  const d = new Date(fecha);
  const mes = MESES[d.getMonth()];
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${d.getFullYear()}`;
}

export default function PerfilPublico() {
  const { nombreUsuario } = useParams();
  const navigate = useNavigate();
  const usuarioSesion = useAuthStore((s) => s.usuario);

  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [proyectosCreados, setProyectosCreados] = useState([]);
  const [proyectosParticipa, setProyectosParticipa] = useState([]);
  // TODO(Silvana): volver a agregar acá, ej:
  // const [apuntes, setApuntes] = useState([]);
  // const [respuestas, setRespuestas] = useState([]);
  const [cargandoTabs, setCargandoTabs] = useState(true);

  useEffect(() => {
    if (usuarioSesion?.nombre_usuario === nombreUsuario) {
      navigate('/perfil', { replace: true, state: { volver: true } });
      return;
    }

    let activo = true;
    setCargando(true);
    setError(null);

    obtenerPerfilPublico(nombreUsuario)
      .then((data) => {
        if (!activo) return;
        setPerfil(data);
      })
      .catch((err) => {
        if (!activo) return;
        setError(err.message);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [nombreUsuario]);

  useEffect(() => {
    if (!perfil?.id) return;
    let activo = true;
    setCargandoTabs(true);

    Promise.allSettled([
      listarProyectos({ creador_id: perfil.id, limite: 50 }),
      listarProyectos({ integrante_id: perfil.id, limite: 50 }),
      // TODO(Silvana): agregar tus promesas, ej:
      // listarApuntesDeUsuario(nombreUsuario),
      // listarRespuestasDeUsuario(nombreUsuario),
    ]).then(
      ([
        creados,
        participa /* TODO(Dilvana): agregar misApuntes, misRespuestas */,
      ]) => {
        if (!activo) return;
        setProyectosCreados(
          creados.status === 'fulfilled' ? creados.value.datos : [],
        );
        setProyectosParticipa(
          participa.status === 'fulfilled'
            ? participa.value.datos.filter((p) => p.creador?.id !== perfil.id)
            : [],
        );
        // TODO(Silvana): agregar tus setters, ej:
        // setApuntes(misApuntes.status === 'fulfilled' ? misApuntes.value : []);
        // setRespuestas(misRespuestas.status === 'fulfilled' ? misRespuestas.value : []);
        setCargandoTabs(false);
      },
    );

    return () => {
      activo = false;
    };
  }, [perfil?.id, nombreUsuario]);

  if (cargando) {
    return (
      <p className='py-16 text-center text-[13px] text-neutral-500'>
        Cargando perfil…
      </p>
    );
  }

  if (error || !perfil) {
    return (
      <div className='mx-auto mt-10 max-w-md rounded-[10px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-[13px] text-red-400'>
        No se pudo cargar este perfil{error ? `: ${error}` : ''}.
      </div>
    );
  }

  return (
    <div>
      {/* BANNER */}
      <div
        className='relative h-[190px] overflow-hidden'
        style={{
          background:
            'linear-gradient(135deg,#1a1a2e 0%,#16213e 40%,#0f3460 70%,#1a1a2e 100%)',
        }}
      >
        <div
          className='pointer-events-none absolute inset-0'
          style={{
            background:
              'radial-gradient(ellipse 60% 80% at 70% 50%, rgba(232,84,106,.18) 0%, transparent 70%), radial-gradient(ellipse 40% 60% at 20% 30%, rgba(99,102,241,.15) 0%, transparent 60%), radial-gradient(ellipse 30% 50% at 85% 20%, rgba(52,211,153,.10) 0%, transparent 60%)',
          }}
        />
        <button
          onClick={() => navigate(-1)}
          className='absolute left-3 top-3 flex items-center gap-1.5 rounded-[10px] border border-white/[0.15] bg-black/45 px-3 py-1.5 text-[11.5px] font-medium text-white/80 backdrop-blur transition hover:bg-black/65 hover:text-white'
        >
          <i className='ti ti-arrow-left text-[14px]' /> Volver
        </button>
      </div>

      <div className='relative z-10 mx-auto -mt-16 flex max-w-4xl items-end gap-4 px-4 sm:px-[28px]'>
        <div className='relative flex-shrink-0'>
          <div className='rounded-full border-4 border-neutral-950 bg-[#1E1E24]'>
            <Mascota
              cara
              avatar={perfil.avatar}
              carrera={perfil.carrera}
              className='h-[132px] w-[132px] rounded-full'
              alt={`Personaje de ${perfil.nombre_usuario}`}
            />
          </div>
        </div>
      </div>

      {/* INFO */}
      <div className='mx-auto max-w-4xl px-4 sm:px-[28px] pb-10 pt-3.5'>
        <NombrePerfil
          perfil={perfil}
          className='block text-[20px] font-bold tracking-tight'
        />
        <div className='mt-px text-[13px] text-neutral-500'>
          u/{perfil.nombre_usuario}
        </div>
        <InsigniasPerfil perfil={perfil} />

        {perfil.biografia && (
          <p className='mt-2.5 max-w-xl text-[13px] leading-relaxed text-neutral-400'>
            {perfil.biografia}
          </p>
        )}

        <div className='mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1.5'>
          {perfil.creado_en && (
            <span className='inline-flex items-center gap-1.5 text-[12px] text-neutral-500'>
              <i className='ti ti-calendar text-[14px]' /> Se unió en{' '}
              <strong className='font-medium text-neutral-400'>
                {formatMesAnio(perfil.creado_en)}
              </strong>
            </span>
          )}
          {perfil.campus && (
            <span className='inline-flex items-center gap-1.5 text-[12px] text-neutral-500'>
              <i className='ti ti-map-pin text-[14px]' /> {perfil.campus}
            </span>
          )}
          {perfil.carrera && (
            <span className='inline-flex items-center gap-1.5 text-[12px] text-neutral-500'>
              <i className='ti ti-school text-[14px]' /> {perfil.carrera.nombre}
            </span>
          )}
          {/*<span className='inline-flex items-center gap-1.5 text-[12px] capitalize text-neutral-500'>
                        <i className='ti ti-id-badge-2 text-[14px]' /> {perfil.rol}
                    </span>*/}
        </div>

        {/* ESTADÍSTICAS (fila plana, sin caja, como el mockup) */}
        <div className='mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-b border-white/[0.07] pb-4'>
          <div className='flex items-baseline gap-1.5'>
            <span className='text-[16px] font-bold text-neutral-100'>
              {perfil.stats.proyectos_creados}
            </span>
            <span className='text-[12px] text-neutral-500'>
              Proyectos creados
            </span>
          </div>
          <div className='flex items-baseline gap-1.5'>
            <span className='text-[16px] font-bold text-pink-500'>
              {perfil.intereses.length}
            </span>
            <span className='text-[12px] text-neutral-500'>Intereses</span>
          </div>
        </div>

        {/* INTERESES */}
        {perfil.intereses.length > 0 && (
          <div className='mt-4'>
            <h2 className='mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-neutral-300'>
              <i className='ti ti-tag text-[14px] text-pink-500' /> Intereses
            </h2>
            <div className='flex flex-wrap gap-1.5'>
              {perfil.intereses.map((et) => {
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
        )}

        {/* PESTAÑAS: conexión con los demás módulos */}
        <PerfilTabs
          proyectosCreados={proyectosCreados}
          proyectosParticipa={proyectosParticipa}
          cargando={cargandoTabs}
          usuarioId={perfil.id}
          rol={perfil.rol}
          rolBase={perfil.rol_base ?? perfil.rol}
          carreraId={perfil.carrera?.id ?? null}
        />
      </div>
    </div>
  );
}