import { Clock3, Flower2, Trash2, Trophy, UserRound, UsersRound } from 'lucide-react';
import type { GameRoom, RoomParticipant } from '../../api/game-api.js';
import { EmptySeat } from './avatar.js';

interface LiveRoomCardProps {
  room: GameRoom;
  currentUserId: number;
  pending?: boolean;
  onJoin: (room: GameRoom) => void;
  onStart: (room: GameRoom) => void;
  onOpenMatch: (matchId: number) => void;
  hasActiveMatch?: boolean;
  onDelete?: (room: GameRoom) => void;
}

const avatarColors = [
  '#557b74',
  '#a55c44',
  '#8e6a9a',
  '#3d718b',
  '#9a7c3e',
  '#786154',
];
const sizes = {
  sm: 'size-8 text-[10px]',
  md: 'size-10 text-xs',
  lg: 'size-11 text-sm',
};

function PlayerAvatar({
  participant,
  size = 'sm',
}: {
  participant: RoomParticipant;
  size?: 'sm' | 'md' | 'lg';
}) {
  const username = participant.user?.username ?? 'Jugador';
  const initials = username
    .split(/[ _-]/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const color =
    avatarColors[participant.userId % avatarColors.length] ?? '#557b74';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[#f7f4ee] font-bold text-white shadow-sm ${sizes[size]}`}
      style={{ backgroundColor: color }}
      aria-label={`Avatar de ${username}`}
    >
      {initials || <UserRound className="size-[55%]" />}
    </span>
  );
}

function modeFor(maxPlayers: number) {
  return `${maxPlayers / 2} vs. ${maxPlayers / 2}`;
}

export default function LiveRoomCard({
  room,
  currentUserId,
  pending = false,
  onJoin,
  onStart,
  onOpenMatch,
  hasActiveMatch = false,
  onDelete,
}: LiveRoomCardProps) {
  const players = room.players ?? [];
  const isParticipant = players.some(
    (player) => player.userId === currentUserId,
  );
  const isOwner = room.ownerId === currentUserId;
  const isFull = players.length >= room.maxPlayers;
  const host =
    players.find((player) => player.userId === room.ownerId) ?? players[0];
  const emptySeats = Array.from({
    length: Math.max(room.maxPlayers - players.length, 0),
  });
  const action =
    room.status === 'closed' ? (
      isParticipant && room.completedMatchId ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => onOpenMatch(room.completedMatchId!)}
          className="rounded-lg border border-[#0a604d] bg-[#e7f0ea] px-4 py-2 text-sm font-bold text-[#075344] shadow-sm disabled:opacity-55"
        >
          Ver resultado
        </button>
      ) : (
        <span className="text-xs font-semibold text-[#68716d]">Mesa cerrada</span>
      )
    ) : room.status === 'playing' ? (
      isParticipant && room.activeMatchId ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => onOpenMatch(room.activeMatchId!)}
          className="rounded-lg bg-linear-to-b from-[#00513f] to-[#003b2d] px-4 py-2 text-sm font-bold text-white shadow-sm disabled:opacity-55"
        >
          Ir a partida
        </button>
      ) : (
        <span className="text-xs font-semibold text-[#68716d]">En juego</span>
      )
    ) : hasActiveMatch ? (
      <span className="text-xs font-semibold text-[#68716d]">
        Tenés una partida activa
      </span>
    ) : isOwner ? (
      <button
        type="button"
        disabled={!isFull || pending}
        onClick={() => onStart(room)}
        className="rounded-lg bg-linear-to-b from-[#00513f] to-[#003b2d] px-4 py-2 text-sm font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-55"
      >
        {isFull ? 'Iniciar partida' : 'Esperando'}
      </button>
    ) : isParticipant ? (
      <span className="text-xs font-semibold text-[#1d704d]">
        Ya estás en la mesa
      </span>
    ) : (
      <button
        type="button"
        disabled={isFull || pending}
        onClick={() => onJoin(room)}
        className="rounded-lg bg-linear-to-b from-[#00513f] to-[#003b2d] px-4 py-2 text-sm font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-55"
      >
        {isFull ? 'Completa' : 'Unirme'}
      </button>
    );

  const seats = (
    <>
      {players.map((player) => (
        <PlayerAvatar key={player.id} participant={player} />
      ))}
      {emptySeats.map((_, index) => (
        <EmptySeat key={`${room.id}-${index}`} size="sm" />
      ))}
    </>
  );
  const deleteAction = onDelete ? (
    <button
      type="button"
      disabled={pending}
      onClick={() => onDelete(room)}
      className="inline-flex size-9 items-center justify-center rounded-lg border border-[#e5aaa3] text-[#a3372e] hover:bg-[#fff0ef] disabled:cursor-not-allowed disabled:opacity-55"
      aria-label={`Eliminar ${room.name}`}
      title="Eliminar mesa de desarrollo"
    >
      <Trash2 className="size-4" />
    </button>
  ) : null;
  return (
    <article className="rounded-2xl border border-[#dedbd2] bg-[#fffdfa] shadow-[0_3px_10px_rgba(44,55,47,.08)]">
      <div className="flex min-h-[156px] items-center gap-3 p-3 md:hidden">
        <PlayerAvatar
          participant={
            host ?? { id: 0, userId: 0, teamNumber: 1, seatPosition: 1 }
          }
          size="lg"
        />
        <div className="min-w-0 flex-1 self-stretch py-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#26342f]">
                {room.name}
              </h3>
              <p className="mt-0.5 truncate text-[11px] text-[#747970]">
                {host?.user?.username ?? 'Sin anfitrión'}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#59645e]">
              {players.length}/{room.maxPlayers}
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">{seats}</div>
        </div>
        <div className="flex h-full flex-col items-end justify-between self-stretch py-1">
          <div className="grid gap-1 text-[10px] text-[#56605a]">
            <span className="inline-flex items-center gap-1">
              <UsersRound className="size-3 text-[#b7873d]" />
              {modeFor(room.maxPlayers)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="size-3 text-[#b7873d]" />
              {room.targetScore} pts.
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3 text-[#b7873d]" />
              {room.turnSeconds} seg.
            </span>
            <span className="inline-flex items-center gap-1">
              <Flower2 className="size-3 text-[#b7873d]" />
              {room.florEnabled ? 'Con flor' : 'Sin flor'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {action}
            {deleteAction}
          </div>
        </div>
      </div>
      <div className="hidden min-h-[272px] p-4 md:block">
        <div className="flex items-start gap-3">
          <PlayerAvatar
            participant={
              host ?? { id: 0, userId: 0, teamNumber: 1, seatPosition: 1 }
            }
            size="md"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-bold text-[#26342f]">{room.name}</h3>
            <p className="text-xs text-[#747970]">
              {host?.user?.username ?? 'Sin anfitrión'}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex rounded-full bg-[#e5f0e8] px-2 py-1 text-[10px] font-bold text-[#1d704d]">
              Pública
            </span>
            <p className="mt-1 text-xs font-semibold text-[#59645e]">
              {players.length}/{room.maxPlayers}
            </p>
          </div>
        </div>
        <div className="my-3 flex min-h-10 items-center gap-1.5 border-b border-[#e5e1d8] pb-3">
          {seats}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-[#4d5852] lg:grid-cols-1">
          <span className="inline-flex items-center gap-1.5">
            <UsersRound className="size-3.5 text-[#b7873d]" />
            {modeFor(room.maxPlayers)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-3.5 text-[#b7873d]" />A {room.targetScore}{' '}
            puntos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5 text-[#b7873d]" />
            {room.turnSeconds} seg. por turno
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flower2 className="size-3.5 text-[#b7873d]" />
            {room.florEnabled ? 'Con flor' : 'Sin flor'}
          </span>
        </div>
        <div className="mt-4 flex min-h-9 items-center gap-2">
          {action}
          {deleteAction}
        </div>
      </div>
    </article>
  );
}
