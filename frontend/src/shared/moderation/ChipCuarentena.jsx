import { useAuthStore } from '@/shared/auth/authStore';
import { esStaff } from '@/shared/auth/roles';

// Marca de cuarentena en listados (en_cuarentena, de marcarCuarentena en el
// backend). Solo llega a quien puede verlo. El staff lee «En cuarentena»; su
// autor (o un participante), «En revisión», que es menos duro. En el detalle se
// usa AvisoCuarentena, con los mismos colores.
export default function ChipCuarentena({ className = '' }) {
  const staff = useAuthStore((s) => esStaff(s.usuario?.rol));

  return (
    <span
      title={
        staff
          ? 'Oculto para la comunidad hasta que cierres sus reportes'
          : 'No visible para la comunidad durante la revisión'
      }
      className={`inline-flex flex-shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-orange-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-orange-400 ring-1 ring-inset ring-orange-500/30 ${className}`}
    >
      <i className='ti ti-eye-off text-[12px]' />
      {staff ? 'En cuarentena' : 'En revisión'}
    </span>
  );
}