import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useBusqueda } from '@/shared/hooks/useBusqueda';
import { useCarreras } from '@/shared/hooks/useCarreras';
import { mensajeDeError } from '@/shared/lib/errores';
import { BUSQUEDA_MAX } from '@/shared/lib/busqueda';
import PageBanner from '@/shared/components/layout/PageBanner';
import Pestanas from '@/shared/components/ui/Pestanas';
import { MaterialFeed } from '@/features/materials';
import { ForumFeed } from '@/features/forum';
import { AnnouncementsFeed } from '@/features/announcements';
import { useAuthStore } from '@/shared/auth/authStore';
import { ROLES, esDocenteBase } from '@/shared/auth/roles';
import { normalizarHashtag, rutaHashtag } from '@/shared/lib/hashtags';
import SelectorCarrera from '@/features/hashtags/components/SelectorCarrera';
import { ANCHO_FEED } from '@/shared/components/layout/anchosFeed';
import { MODULOS } from '@/shared/config/modulos';

// mismo orden que en las comunidades
const PESTANAS = [
  { id: 'foro', label: 'Foro', icono: MODULOS.foro.icono },
  { id: 'materiales', label: 'Materiales', icono: MODULOS.materiales.icono },
  { id: 'anuncios', label: 'Anuncios', icono: MODULOS.anuncios.icono },
];

export default function HashtagPage() {
  const { nombre = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const usuario = useAuthStore((s) => s.usuario);
  const esSuperadmin = usuario?.rol === ROLES.SUPERADMIN;
  // sin apartado Académico, igual que en la barra lateral: todo superadmin y
  // el docente (que entra a lo académico por las comunidades)
  const sinAcademico = esSuperadmin || esDocenteBase(usuario);

  const {
    data: carreras = [],
    isPending: cargandoCarreras,
    isError: errorCarreras,
    error,
    refetch,
  } = useCarreras();

  const hashtag = normalizarHashtag(nombre);

  // El texto pertenece al hashtag en que se escribió: al pasar a otro hashtag
  // (misma ruta, mismo componente) vuelve a vacío; al cambiar de pestaña o de
  // carrera se conserva. Antes de los return tempranos (reglas de los hooks).
  const [busquedaGuardada, setBusquedaGuardada] = useState({
    hashtag,
    texto: '',
  });
  const textoBusqueda =
    busquedaGuardada.hashtag === hashtag ? busquedaGuardada.texto : '';
  const setTextoBusqueda = (texto) => setBusquedaGuardada({ hashtag, texto });
  const busqueda = useBusqueda(textoBusqueda);
  // sin pestaña, o una desconocida (?pestana=xyz), cae en Foro
  const pedida = params.get('pestana');
  const pestana = PESTANAS.some((p) => p.id === pedida) ? pedida : 'foro';
  // módulo de la pestaña, para el breadcrumb
  const modulo = { label: MODULOS[pestana].label, to: MODULOS[pestana].ruta };

  // Carrera mostrada: la de ?carrera=<código> si es válida; si no, la del
  // usuario (el superadmin también elige carrera al registrarse). Si no tiene
  // ninguna, debe elegirla.
  const codigoPedido = params.get('carrera')?.toLowerCase() ?? null;
  const carreraPedida = carreras.find(
    (c) => c.codigo.toLowerCase() === codigoPedido,
  );
  const carreraPropia = carreras.find((c) => c.id === usuario?.carrera_id);
  const carrera = carreraPedida ?? carreraPropia ?? null;
  // fuera de la carrera propia (o siendo superadmin) el contexto es la comunidad
  const enComunidad = !!carrera && (esSuperadmin || carrera.id !== carreraPropia?.id);

  // /hashtag/Cálculo -> /hashtag/calculo (la misma forma que guarda el backend)
  if (!hashtag)
    return (
      <Navigate
        to='/'
        replace
      />
    );
  if (hashtag !== nombre) {
    return (
      <Navigate
        to={rutaHashtag(hashtag, pestana, codigoPedido)}
        replace
      />
    );
  }

  function cambiarPestana(id) {
    const siguiente = new URLSearchParams(params);
    if (id === 'foro') siguiente.delete('pestana');
    else siguiente.set('pestana', id);
    setParams(siguiente, { replace: true });
  }

  function cambiarCarrera(codigo) {
    const siguiente = new URLSearchParams(params);
    siguiente.set('carrera', codigo.toLowerCase());
    setParams(siguiente, { replace: true });
  }

  // la comunidad abre en Foro por defecto; las otras pestañas van en la URL
  const rutaComunidad = carrera
    ? `/comunidad/${carrera.codigo.toLowerCase()}${pestana === 'foro' ? '' : `?pestana=${pestana}`
    }`
    : null;

  let breadcrumb = [
    { label: 'Inicio', to: '/' },
    { label: 'Académico' },
    modulo,
    { label: `#${hashtag}` },
  ];
  if (enComunidad) {
    breadcrumb = [
      { label: 'Inicio', to: '/' },
      { label: 'Comunidades' },
      { label: carrera.nombre, to: rutaComunidad },
      { label: `#${hashtag}` },
    ];
  } else if (sinAcademico) {
    breadcrumb = [
      { label: 'Inicio', to: '/' },
      { label: 'Comunidades' },
      { label: `#${hashtag}` },
    ];
  }

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      <PageBanner
        icon='ti-hash'
        title={`#${hashtag}`}
        subtitle={
          carrera
            ? `Publicaciones con #${hashtag} en ${carrera.nombre}`
            : `Publicaciones con #${hashtag}`
        }
        searchPlaceholder={`Buscar en #${hashtag}...`}
        searchValue={textoBusqueda}
        onSearchChange={setTextoBusqueda}
        searchMaxLength={BUSQUEDA_MAX}
        breadcrumb={breadcrumb}
        extra={
          <SelectorCarrera
            carreras={carreras}
            carrera={carrera}
            onCambiar={cambiarCarrera}
            colorActivo={MODULOS[pestana].color.texto}
          />
        }
      />

      <Pestanas
        pestanas={PESTANAS}
        activa={pestana}
        onCambiar={cambiarPestana}
        acento={MODULOS[pestana].color.acento}
      />

      {cargandoCarreras && (
        <div className='flex flex-1 items-center justify-center'>
          <i className='ti ti-loader-2 animate-spin text-2xl text-neutral-600' />
        </div>
      )}
      {!cargandoCarreras && !carrera && (
        <div className='flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-[13px] text-neutral-500'>
          {errorCarreras ? (
            <>
              <p>{mensajeDeError(error, 'No se pudieron cargar las carreras.')}</p>
              <button
                type='button'
                onClick={() => refetch()}
                className='font-semibold text-neutral-300 underline-offset-2 hover:underline'
              >
                Reintentar
              </button>
            </>
          ) : (
            `Elige una carrera para ver las publicaciones con #${hashtag}.`
          )}
        </div>
      )}
      {/* zona con scroll de los feeds (barra en el borde derecho) */}
      <div className='min-h-0 flex-1 overflow-y-auto'>
        <div className={`mx-auto w-full ${ANCHO_FEED}`}>
          {carrera && pestana === 'materiales' && (
            <MaterialFeed
              carreraId={carrera.id}
              hashtag={hashtag}
              busqueda={busqueda}
            />
          )}
          {carrera && pestana === 'foro' && (
            <ForumFeed
              carreraId={carrera.id}
              hashtag={hashtag}
              busqueda={busqueda}
              permitirCrear={false}
            />
          )}
          {carrera && pestana === 'anuncios' && (
            <AnnouncementsFeed
              carreraId={carrera.id}
              hashtag={hashtag}
              busqueda={busqueda}
              permitirCrear={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}