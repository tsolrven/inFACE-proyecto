import { CARGO_LABEL, ROL_LABEL } from '@/shared/auth/roles';

const COLOR_ROL = {
  estudiante: 'bg-sky-400/10 text-sky-300',
  docente: 'bg-emerald-400/10 text-emerald-300',
};
const COLOR_CARGO = {
  cee: 'bg-violet-400/10 text-violet-300',
  tutor: 'bg-fuchsia-400/10 text-fuchsia-300',
};

const CHIP =
  'inline-flex flex-shrink-0 items-center whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none';

// Chips con el rol del autor y sus cargos vigentes («Estudiante», «CEE ICINF»).
// Recibe el autor de formatearAutorConRol (backend, shared/content/selects.js).
// El cargo lleva la carrera: se puede comentar en la comunidad de otra. Una
// cuenta eliminada no tiene rol: sin chips. Va dentro de una fila flex-wrap.
export default function ChipsAutor({ autor }) {
  if (!autor?.rol_base) return null;

  return (
    <>
      <span className={`${CHIP} ${COLOR_ROL[autor.rol_base] ?? ''}`}>
        {ROL_LABEL[autor.rol_base] ?? autor.rol_base}
      </span>
      {autor.cargos?.map((c) => (
        <span
          key={`${c.tipo}-${c.carrera}`}
          className={`${CHIP} ${COLOR_CARGO[c.tipo] ?? ''}`}
        >
          {CARGO_LABEL[c.tipo] ?? c.tipo} {c.carrera}
        </span>
      ))}
    </>
  );
}