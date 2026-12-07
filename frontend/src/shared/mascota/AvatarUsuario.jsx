import Mascota from '@/shared/mascota/Mascota';

export default function AvatarUsuario({
  usuario,
  className = 'h-8 w-8',
  style,
  title,
}) {
  return (
    <div
      title={title}
      style={style}
      className={`flex-shrink-0 overflow-hidden rounded-full bg-pink-500/10 ${className}`}
    >
      <Mascota
        cara
        avatar={usuario?.avatar}
        carrera={usuario?.carrera}
        className='h-full w-full'
      />
    </div>
  );
}
