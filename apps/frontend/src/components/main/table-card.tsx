import { Clock3, Flower2, LockKeyhole, Trophy, UsersRound } from 'lucide-react';
import type { MockTable } from '../../data/mock-tables.js';
import Avatar, { EmptySeat } from './avatar.js';

interface TableCardProps {
  table: MockTable;
  joined?: boolean;
  onJoin: (table: MockTable) => void;
}
const JoinButton = ({ table, joined, onJoin }: TableCardProps) => (
  <button
    type="button"
    disabled={joined || table.status === 'playing'}
    onClick={() => onJoin(table)}
    className="rounded-lg bg-linear-to-b from-[#00513f] to-[#003b2d] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
  >
    {joined ? 'Unido' : table.status === 'playing' ? 'En juego' : 'Unirme'}
  </button>
);

export default function TableCard({
  table,
  joined = false,
  onJoin,
}: TableCardProps) {
  const emptySeats = Array.from({
    length: table.capacity - table.players.length,
  });
  const seats = (
    <>
      {table.players.map((player) => (
        <Avatar key={player.username} player={player} size="sm" />
      ))}
      {emptySeats.map((_, index) => (
        <EmptySeat key={`${table.id}-${index}`} size="sm" />
      ))}
    </>
  );
  return (
    <article className="rounded-2xl border border-[#dedbd2] bg-[#fffdfa] shadow-[0_3px_10px_rgba(44,55,47,.08)]">
      <div className="flex min-h-[156px] items-center gap-3 p-3 md:hidden">
        <Avatar player={table.host} size="lg" />
        <div className="min-w-0 flex-1 self-stretch py-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#26342f]">
                {table.host.username}
              </h3>
              <span
                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold ${table.privacy === 'Pública' ? 'bg-[#e5f0e8] text-[#1d704d]' : 'bg-[#f5e7d3] text-[#8a5e2b]'}`}
              >
                {table.privacy === 'Pública' ? (
                  'Pública'
                ) : (
                  <>
                    <LockKeyhole className="mr-1 size-2.5" />
                    Privada
                  </>
                )}
              </span>
            </div>
            <span className="text-xs font-semibold text-[#59645e]">
              {table.players.length}/{table.capacity}
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">{seats}</div>
        </div>
        <div className="flex h-full flex-col items-end justify-between self-stretch py-1">
          <div className="grid gap-1 text-[10px] text-[#56605a]">
            <span className="inline-flex items-center gap-1">
              <UsersRound className="size-3 text-[#b7873d]" />
              {table.mode}
            </span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="size-3 text-[#b7873d]" />
              {table.points} pts.
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3 text-[#b7873d]" />
              {table.turnSeconds} seg.
            </span>
            <span className="inline-flex items-center gap-1">
              <Flower2 className="size-3 text-[#b7873d]" />
              {table.flor ? 'Con flor' : 'Sin flor'}
            </span>
          </div>
          <JoinButton table={table} joined={joined} onJoin={onJoin} />
        </div>
      </div>
      <div className="hidden min-h-[292px] p-4 md:block">
        <div className="flex items-start gap-3">
          <Avatar player={table.host} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-bold text-[#26342f]">
              {table.host.username}
            </h3>
            <p className="text-xs text-[#747970]">Anfitrión</p>
          </div>
          <div className="text-right">
            <span
              className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${table.privacy === 'Pública' ? 'bg-[#e5f0e8] text-[#1d704d]' : 'bg-[#f5e7d3] text-[#8a5e2b]'}`}
            >
              {table.privacy === 'Pública' ? (
                'Pública'
              ) : (
                <>
                  <LockKeyhole className="mr-1 size-3" />
                  Privada
                </>
              )}
            </span>
            <p className="mt-1 text-xs font-semibold text-[#59645e]">
              {table.players.length}/{table.capacity}
            </p>
          </div>
        </div>
        <div className="my-3 flex min-h-10 items-center gap-1.5 border-b border-[#e5e1d8] pb-3">
          {seats}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-[#4d5852] lg:grid-cols-1">
          <span className="inline-flex items-center gap-1.5">
            <UsersRound className="size-3.5 text-[#b7873d]" />
            {table.mode}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="size-3.5 text-[#b7873d]" />A {table.points}{' '}
            puntos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5 text-[#b7873d]" />
            {table.turnSeconds} seg. por turno
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flower2 className="size-3.5 text-[#b7873d]" />
            {table.flor ? 'Con flor' : 'Sin flor'}
          </span>
        </div>
        <div className="mt-4">
          <JoinButton table={table} joined={joined} onJoin={onJoin} />
        </div>
      </div>
    </article>
  );
}
