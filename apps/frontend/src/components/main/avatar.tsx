import { UserRound } from 'lucide-react';
import { useState } from 'react';
import type { MockPlayer } from '../../data/mock-tables.js';

interface AvatarProps {
  player: MockPlayer;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}
const sizes = {
  sm: 'size-8 text-[10px]',
  md: 'size-10 text-xs',
  lg: 'size-11 text-sm',
};

export default function Avatar({
  player,
  size = 'md',
  className = '',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = player.username
    .split(/[_\s-]/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#f7f4ee] font-bold shadow-sm ${sizes[size]} ${className}`;
  if (player.avatarKind === 'photo' && player.photoUrl && !failed) {
    return (
      <img
        className={`${base} bg-[#e6e1d8] object-cover`}
        src={player.photoUrl}
        alt={`Avatar de ${player.username}`}
        onError={() => setFailed(true)}
      />
    );
  }
  if (player.avatarKind === 'initials') {
    return (
      <span
        className={`${base} text-white`}
        style={{ backgroundColor: player.color ?? '#526f70' }}
        aria-label={`Avatar de ${player.username}`}
      >
        {initials}
      </span>
    );
  }
  return (
    <span
      className={`${base} bg-[#e5e7e2] text-[#5f6d67]`}
      aria-label={`Avatar predeterminado de ${player.username}`}
    >
      <UserRound className="size-[55%]" />
    </span>
  );
}

export function EmptySeat({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#b8bcb6] bg-[#f7f4ee] ${sizes[size]}`}
      aria-label="Lugar disponible"
    >
      <UserRound className="size-[50%] text-[#a5aca5]" />
    </span>
  );
}
