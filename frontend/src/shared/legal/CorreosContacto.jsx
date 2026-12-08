import { RESPONSABLE } from '@/shared/legal/terminos';

//* Correos de contacto como enlaces que abren el programa de correo
export default function CorreosContacto() {
  return RESPONSABLE.correos.map((correo, i) => (
    <span key={correo}>
      {i > 0 && (i === RESPONSABLE.correos.length - 1 ? ' y ' : ', ')}
      <a
        href={`mailto:${correo}`}
        className='text-violet-400 underline hover:text-violet-300'
      >
        {correo}
      </a>
    </span>
  ));
}
