import { useState } from 'react';
import Modal, { ModalHeader, ModalBody } from '@/shared/components/ui/Modal';
import Button from '@/shared/components/ui/Button';
import CopiaContenido from '@/features/admin/components/CopiaContenido';

// Lo que no se ve en el resumen, para saber si vale la pena abrir la copia:
// «2 archivos, enlaces, código».
function otrosElementos({ partes, archivos = [] }, mostrada) {
  const capitulos = partes.filter((p) => p.etiqueta?.startsWith('Capítulo:'));
  const textos = partes
    .filter((p) => p !== mostrada && p.etiqueta && !capitulos.includes(p))
    .map((p) => p.etiqueta.replace(/ \(.*\)$/, '').toLowerCase());
  const contar = (n, uno, varios) => (n > 0 ? [`${n} ${n === 1 ? uno : varios}`] : []);
  return [
    ...contar(archivos.length, 'archivo', 'archivos'),
    ...contar(capitulos.length, 'capítulo', 'capítulos'),
    ...textos,
  ].join(', ');
}

// Vista compacta de una copia guardada: título, extracto y qué más incluye. Con
// `boton`, la copia completa se abre en su propio modal.
//   encabezado: línea sobre el título («Como estaba al reportarse»)
//   boton:      texto del botón. Sin él no se ofrece abrir la copia
//   subtitulo:  en el modal, de cuándo es la copia
//   nota:       en el modal, bajo la copia (p. ej. archivos ya borrados)
//   acciones:   otros botones, junto al de la copia
export default function ResumenCopia({
  copia,
  tipo,
  titulo,
  base,
  encabezado,
  boton,
  subtitulo,
  nota,
  acciones,
}) {
  const [abierta, setAbierta] = useState(false);
  const principal = copia.partes[0];
  const otros = otrosElementos(copia, principal);

  return (
    <div>
      <p className='mb-1 text-[11.5px] text-neutral-500'>{encabezado}</p>
      {titulo && tipo !== 'comentario' && (
        <p className='line-clamp-2 break-words text-[13px] font-medium leading-relaxed text-neutral-100'>
          {titulo}
        </p>
      )}
      <p className='mt-0.5 line-clamp-3 break-words text-[12.5px] leading-relaxed text-neutral-400'>
        {principal?.texto ?? (
          <span className='italic text-neutral-500'>
            {tipo === 'comentario' ? 'Solo tenía una imagen.' : 'Sin más texto.'}
          </span>
        )}
      </p>
      {otros && (
        <p className='mt-1.5 flex items-center gap-1 text-[11.5px] text-neutral-500'>
          <i className='ti ti-paperclip' />
          Incluye: {otros}
        </p>
      )}

      {(boton || acciones) && (
        <div className='mt-2.5 flex flex-wrap justify-end gap-2'>
          {boton && (
            <Button
              size='sm'
              icon='ti-file-search'
              onClick={() => setAbierta(true)}
            >
              {boton}
            </Button>
          )}
          {acciones}
        </div>
      )}

      {abierta && (
        <Modal
          open
          onClose={() => setAbierta(false)}
          maxWidth='640px'
        >
          <ModalHeader
            title={encabezado}
            subtitle={subtitulo}
            onClose={() => setAbierta(false)}
          />
          <ModalBody>
            <CopiaContenido
              copia={copia}
              tipo={tipo}
              titulo={titulo}
              base={base}
            />
            {nota && (
              <p className='mt-2 text-[11px] text-neutral-600'>{nota}</p>
            )}
          </ModalBody>
        </Modal>
      )}
    </div>
  );
}