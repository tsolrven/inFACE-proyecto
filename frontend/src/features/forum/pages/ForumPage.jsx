import RightPanel from '@/shared/components/layout/RightPanel';
import { ANCHO_FEED } from '@/shared/components/layout/anchosFeed';
import RpCard from '@/shared/components/layout/RpCard';
import RpRules from '@/shared/components/layout/RpRules';
import PageBanner from '@/shared/components/layout/PageBanner';
import ForumFeed from '@/features/forum/components/ForumFeed';
import { useAuthStore } from '@/shared/auth/authStore';
import { useState } from 'react';
import { useBusqueda } from '@/shared/hooks/useBusqueda';
import { BUSQUEDA_MAX } from '@/shared/lib/busqueda';
import BotonVerGuardados from '@/shared/post/bookmarks/BotonVerGuardados';
import ForumGuardados from '@/features/forum/components/ForumGuardados';
import FiltrosForoCard from '@/features/forum/components/FiltrosForoCard';
import TopColaboradoresCard from '@/shared/statistics/TopColaboradoresCard';
import TagsPopularesCard from '@/shared/statistics/TagsPopularesCard';

const rules = [
  'Publica solo en ramos de tu carrera; puedes leer, comentar y votar en las demás.',
  'Escribe un título claro: otros lo buscarán antes de preguntar.',
  'Marca como resuelta la respuesta que te sirvió.',
  'No compartas respuestas de pruebas o tareas evaluadas.',
  'Respeta a la comunidad: reporta, no respondas con ataques.',
];

export default function ForumPage() {
  const usuario = useAuthStore((s) => s.usuario);
  const carreraId = usuario?.carrera_id ?? null;
  const carreraNombre = usuario?.carreras?.[0]?.nombre ?? 'tu carrera';
  const [vista, setVista] = useState('publicaciones');

  // un solo texto para ambas pestañas: se conserva al cambiar entre
  // Publicaciones y Guardados (ver useBusqueda: debounce y borrado inmediato)
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const busqueda = useBusqueda(textoBusqueda);

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
        <PageBanner
          icon='ti-message-circle-2'
          iconColor='text-emerald-400'
          iconBg='bg-emerald-400/10 border-emerald-400/30'
          gradient='linear-gradient(135deg, rgba(52,211,153,0.07) 0%, rgba(96,165,250,0.05) 100%)'
          title='Foro por ramos'
          subtitle={`${carreraNombre} · Preguntas y conversaciones por ramo`}
          searchPlaceholder={
            vista === 'publicaciones'
              ? 'Buscar en el foro...'
              : 'Buscar en tus guardados...'
          }
          searchValue={textoBusqueda}
          onSearchChange={setTextoBusqueda}
          searchMaxLength={BUSQUEDA_MAX}
          breadcrumb={[
            { label: 'Inicio', to: '/' },
            { label: 'Académico' },
            { label: 'Foro por ramos' },
          ]}
        extra={
          <BotonVerGuardados
            activo={vista === 'guardados'}
            onCambiar={(ver) => setVista(ver ? 'guardados' : 'publicaciones')}
            color='emerald'
          />
        }
        />

      {/* zona con scroll bajo el banner: la barra queda en el borde derecho
          de la pantalla. Es contenedor de tamaño para que el panel sticky
          mida su alto visible (100cqh) */}
      <div className='min-h-0 flex-1 overflow-y-auto [container-type:size]'>
        {/* feed + panel flotante, centrados juntos */}
        <div className='flex justify-center gap-1 px-2'>
          <div
            className={`flex min-w-0 flex-1 flex-col ${ANCHO_FEED.foro}`}
          >
          {vista === 'publicaciones' ? (
          <ForumFeed
            carreraId={carreraId}
            busqueda={busqueda}
          />
        ) : (
          <ForumGuardados
            busqueda={busqueda}
            carreraId={carreraId}
          />
        )}
      </div>

          <RightPanel flotante>
        <RpCard
          title='Acerca del foro'
          icon='ti-info-circle'
        >
          <p className='mb-2.5 text-[12px] leading-relaxed text-neutral-400'>
            Espacio para resolver dudas y conversar sobre los ramos de{' '}
            <span className='font-semibold text-neutral-200'>
              {carreraNombre}
            </span>
          </p>
        </RpCard>

        {vista === 'publicaciones' && (
          <FiltrosForoCard carreraId={carreraId} />
        )}

        <TopColaboradoresCard
          tipo='hilo'
          carreraId={carreraId}
        />

        <TagsPopularesCard
          tipo='hilo'
          carreraId={carreraId}
        />

        <RpCard
          title='Normas del foro'
          icon='ti-clipboard-list'
          iconColor='text-emerald-400'
        >
          <RpRules items={rules} />
        </RpCard>
          </RightPanel>
        </div>
      </div>
    </div>
  );
}