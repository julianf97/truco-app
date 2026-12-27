import { Filter, Plus, RefreshCw, Search, Shuffle, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../../api/http-client.js';
import {
  createGameRoom,
  deleteGameRoom,
  joinGameRoom,
  listGameRooms,
  startGameRoom,
  type GameRoom,
  type GameState,
} from '../../api/game-api.js';
import LiveRoomCard from '../../components/main/live-room-card.js';
import {
  subscribeToLobbyChanged,
  subscribeToMatchStarted,
  subscribeToRealtimeReconnect,
} from '../../realtime/socket-client.js';

type ModalKind = 'create' | 'code' | null;
type LobbyStatus = 'available' | 'playing' | 'closed';
type PointsFilter = 'Todas' | '15' | '30';
type FlorFilter = 'Todas' | 'Con flor' | 'Sin flor';
type ModeFilter = 'Todas' | '1 vs. 1' | '2 vs. 2' | '3 vs. 3';
const modes: ModeFilter[] = ['Todas', '1 vs. 1', '2 vs. 2', '3 vs. 3'];
const isDevelopment = import.meta.env.DEV;

function errorMessage(cause: unknown) {
  return cause instanceof ApiError || cause instanceof Error
    ? cause.message
    : 'No se pudo completar la operación.';
}

function Modal({
  kind,
  onClose,
  onRoomCreated,
}: {
  kind: Exclude<ModalKind, null>;
  onClose: () => void;
  onRoomCreated: (room: GameRoom) => void;
}) {
  const [name, setName] = useState('Mesa de práctica');
  const [maxPlayers, setMaxPlayers] = useState<2 | 4 | 6>(2);
  const [targetScore, setTargetScore] = useState<15 | 30>(30);
  const [turnSeconds, setTurnSeconds] = useState<15 | 20 | 30>(30);
  const [florEnabled, setFlorEnabled] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = kind === 'create' ? 'Crear una mesa' : 'Ingresar con código';
  const createRoom = async () => {
    setPending(true);
    setError(null);
    try {
      const response = await createGameRoom({
        name,
        maxPlayers,
        targetScore,
        turnSeconds,
        florEnabled,
        puntaYHachaEnabled: false,
        visibility: 'public',
      });
      onRoomCreated(response.room);
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#032c23]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <section className="w-full max-w-md rounded-2xl bg-[#f7f4ee] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif]">
            {title}
          </h2>
          <button
            className="rounded-lg p-1 text-[#4d5852] hover:bg-black/5"
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X />
          </button>
        </div>
        {kind === 'create' ? (
          <div className="mt-5 grid gap-3">
            <label className="grid gap-1 text-sm font-semibold text-[#303834]">
              Nombre de la mesa
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"
                minLength={3}
                maxLength={255}
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-[#303834]">
              Modalidad
              <select
                value={maxPlayers}
                onChange={(event) =>
                  setMaxPlayers(Number(event.target.value) as 2 | 4 | 6)
                }
                className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"
              >
                <option value={2}>1 vs. 1</option>
                <option value={4}>2 vs. 2</option>
                <option value={6}>3 vs. 3</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-[#303834]">
              Puntos
              <select
                value={targetScore}
                onChange={(event) =>
                  setTargetScore(Number(event.target.value) as 15 | 30)
                }
                className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"
              >
                <option value={15}>15 puntos</option>
                <option value={30}>30 puntos</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-[#303834]">
              Tiempo por turno
              <select
                value={turnSeconds}
                onChange={(event) =>
                  setTurnSeconds(Number(event.target.value) as 15 | 20 | 30)
                }
                className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"
              >
                <option value={15}>15 segundos</option>
                <option value={20}>20 segundos</option>
                <option value={30}>30 segundos</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#303834]">
              <input
                checked={florEnabled}
                onChange={(event) => setFlorEnabled(event.target.checked)}
                type="checkbox"
                className="size-4 accent-[#075344]"
              />
              Con flor
            </label>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-[#d9d4ca] bg-[#fffdfa] p-4 text-sm leading-6 text-[#56605b]">
            El ingreso por código todavía necesita un endpoint de búsqueda
            específico. Las mesas públicas ya se muestran directamente en este
            lobby.
          </p>
        )}
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-[#fff0ef] p-3 text-sm text-[#a3372e]"
          >
            {error}
          </p>
        ) : null}
        {kind === 'create' ? (
          <button
            className="mt-6 h-11 w-full rounded-lg bg-[#075344] font-bold text-white hover:bg-[#096b56] disabled:opacity-60"
            disabled={pending || name.trim().length < 3}
            type="button"
            onClick={() => void createRoom()}
          >
            {pending ? 'Creando…' : 'Crear mesa'}
          </button>
        ) : (
          <button
            className="mt-6 h-11 w-full rounded-lg border border-[#d8d5cc] bg-white font-bold text-[#4d5852]"
            type="button"
            onClick={onClose}
          >
            Entendido
          </button>
        )}
      </section>
    </div>
  );
}

interface MesasPageProps {
  currentUserId: number;
  onMatchStarted: (matchId: number, state?: GameState) => void;
}
export default function MesasPage({
  currentUserId,
  onMatchStarted,
}: MesasPageProps) {
  const [status, setStatus] = useState<LobbyStatus>('available');
  const [mode, setMode] = useState<ModeFilter>('Todas');
  const [query, setQuery] = useState('');
  const [points, setPoints] = useState<PointsFilter>('Todas');
  const [flor, setFlor] = useState<FlorFilter>('Todas');
  const [advanced, setAdvanced] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [matching, setMatching] = useState(false);
  const [rooms, setRooms] = useState<GameRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomPendingId, setRoomPendingId] = useState<number | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const latestRoomsRequest = useRef(0);

  const loadRooms = useCallback(async (background = false) => {
    const requestNumber = latestRoomsRequest.current + 1;
    latestRoomsRequest.current = requestNumber;

    if (!background) {
      setLoadingRooms(true);
      setRoomError(null);
    }

    try {
      const response = await listGameRooms();
      if (requestNumber !== latestRoomsRequest.current) return;

      setRooms(response.rooms);

    } catch (cause) {
      if (!background && requestNumber === latestRoomsRequest.current) {
        setRoomError(errorMessage(cause));
      }
    } finally {
      if (!background && requestNumber === latestRoomsRequest.current) {
        setLoadingRooms(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(
    () => subscribeToMatchStarted(({ matchId }) => onMatchStarted(matchId)),
    [onMatchStarted],
  );

  useEffect(
    () => subscribeToLobbyChanged(() => void loadRooms(true)),
    [loadRooms],
  );

  useEffect(
    () => subscribeToRealtimeReconnect(() => void loadRooms(true)),
    [loadRooms],
  );

  const results = useMemo(
    () =>
      rooms.filter((room) => {
        const normalizedQuery = query.trim().toLowerCase();
        const roomMode =
          `${room.maxPlayers / 2} vs. ${room.maxPlayers / 2}` as ModeFilter;
        const matchesStatus =
          status === 'available'
            ? room.status === 'waiting'
            : status === 'playing'
              ? room.status === 'playing'
              : room.status === 'closed';
        const playerMatches =
          room.players?.some((player) =>
            player.user?.username.toLowerCase().includes(normalizedQuery),
          ) ?? false;
        return (
          matchesStatus &&
          (mode === 'Todas' || roomMode === mode) &&
          (points === 'Todas' || String(room.targetScore) === points) &&
          (flor === 'Todas' || room.florEnabled === (flor === 'Con flor')) &&
          (!normalizedQuery ||
            room.name.toLowerCase().includes(normalizedQuery) ||
            playerMatches)
        );
      }),
    [flor, mode, points, query, rooms, status],
  );

  const activeMatchId = useMemo(
    () =>
      rooms.find(
        (room) =>
          room.status === 'playing' &&
          room.activeMatchId &&
          room.players?.some((player) => player.userId === currentUserId),
      )?.activeMatchId ?? null,
    [currentUserId, rooms],
  );
  const hasActiveMatch = activeMatchId !== null;

  const createRoom = (room: GameRoom) => {
    setRooms((current) => [room, ...current]);
    void loadRooms();
  };
  const joinRoom = async (room: GameRoom) => {
    if (hasActiveMatch) {
      setRoomError('Terminá tu partida actual antes de unirte a otra mesa.');
      return;
    }

    setRoomPendingId(room.id);
    setRoomError(null);
    try {
      const response = await joinGameRoom(room.id);
      if (response.match) {
        onMatchStarted(response.match.matchId, response.match.state);
        return;
      }
      await loadRooms();
    } catch (cause) {
      setRoomError(errorMessage(cause));
    } finally {
      setRoomPendingId(null);
    }
  };
  const startRoom = async (room: GameRoom) => {
    if (hasActiveMatch) {
      setRoomError('Terminá tu partida actual antes de iniciar otra mesa.');
      return;
    }

    setRoomPendingId(room.id);
    setRoomError(null);
    try {
      const response = await startGameRoom(room.id);
      onMatchStarted(response.matchId, response.state);
    } catch (cause) {
      setRoomError(errorMessage(cause));
    } finally {
      setRoomPendingId(null);
    }
  };
  const deleteRoom = async (room: GameRoom) => {
    const confirmed = window.confirm(
      `¿Eliminar definitivamente la mesa “${room.name}” y toda su partida?`,
    );
    if (!confirmed) return;

    setRoomPendingId(room.id);
    setRoomError(null);
    try {
      await deleteGameRoom(room.id);
      setRooms((current) =>
        current.filter((currentRoom) => currentRoom.id !== room.id),
      );
    } catch (cause) {
      setRoomError(errorMessage(cause));
    } finally {
      setRoomPendingId(null);
    }
  };
  const playNow = () => {
    if (hasActiveMatch) {
      setRoomError('Ya tenés una partida activa. Podés volver a ella desde la mesa en juego.');
      return;
    }

    const firstOpenRoom = rooms.find(
      (room) =>
        room.status === 'waiting' &&
        room.ownerId !== currentUserId &&
        (room.players?.length ?? 0) < room.maxPlayers,
    );
    if (firstOpenRoom) {
      void joinRoom(firstOpenRoom);
      return;
    }
    setMatching(true);
    window.setTimeout(() => setMatching(false), 900);
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-7 md:px-7 md:pb-10 md:pt-9 lg:px-10">
      <div className="flex flex-col gap-5 border-b border-[#dcd7cd] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[34px] leading-none font-bold tracking-tight text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif] md:text-[46px]">
            Mesas de juego
          </h1>
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-[#59645e]">
            <span className="size-2.5 rounded-full bg-[#26aa63] shadow-[0_0_0_3px_rgba(38,170,99,.13)]" />
            {rooms.reduce(
              (total, room) => total + (room.players?.length ?? 0),
              0,
            )}{' '}
            jugadores en mesas
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {activeMatchId ? (
            <button
              className="col-span-2 inline-flex h-11 items-center justify-center rounded-xl border border-[#0a604d] bg-[#e7f0ea] px-4 text-sm font-bold text-[#075344] hover:bg-[#d8e8dd] sm:col-span-1"
              onClick={() => onMatchStarted(activeMatchId)}
              type="button"
            >
              Volver a partida
            </button>
          ) : null}
          <button
            className="order-first col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-linear-to-b from-[#00513f] to-[#003b2d] px-5 text-sm font-bold text-white shadow-sm hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55 sm:order-none"
            onClick={playNow}
            disabled={hasActiveMatch}
            type="button"
          >
            <Shuffle className="size-4" />
            {matching ? 'Buscando mesa…' : 'Jugar ahora'}
          </button>
          <button
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#0a604d] bg-[#f7f4ee] px-4 text-sm font-bold text-[#075344] hover:bg-[#eaf0ec] disabled:cursor-not-allowed disabled:opacity-55"
            onClick={() => {
              if (hasActiveMatch) {
                setRoomError('Terminá tu partida actual antes de crear otra mesa.');
                return;
              }

              setModal('create');
            }}
            disabled={hasActiveMatch}
            type="button"
          >
            <Plus className="size-4" />
            Crear mesa
          </button>
          <button
            className="inline-flex h-11 items-center justify-center rounded-xl border border-[#cfcac0] bg-[#fffdfa] px-4 text-sm font-bold text-[#3e4b45] hover:bg-white"
            onClick={() => setModal('code')}
            type="button"
          >
            Ingresar con código
          </button>
        </div>
      </div>
      {roomError ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-[#e4aaa3] bg-[#fff1ef] p-3 text-sm text-[#a3372e]"
        >
          {roomError}
        </p>
      ) : null}
      <section className="mt-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex rounded-xl border border-[#d8d4ca] bg-[#efece5] p-1">
            <button
              onClick={() => setStatus('available')}
              className={`h-9 flex-1 rounded-lg px-5 text-sm font-bold ${status === 'available' ? 'bg-[#075344] text-white shadow-sm' : 'text-[#56605b]'}`}
              type="button"
            >
              Disponibles
            </button>
            <button
              onClick={() => setStatus('playing')}
              className={`h-9 flex-1 rounded-lg px-5 text-sm font-bold ${status === 'playing' ? 'bg-[#075344] text-white shadow-sm' : 'text-[#56605b]'}`}
              type="button"
            >
              En juego
            </button>
            {isDevelopment ? (
              <button
                onClick={() => setStatus('closed')}
                className={`h-9 flex-1 rounded-lg px-5 text-sm font-bold ${status === 'closed' ? 'bg-[#075344] text-white shadow-sm' : 'text-[#56605b]'}`}
                type="button"
              >
                Cerradas
              </button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <label className="relative flex-1 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7d857e]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-10 w-full rounded-xl border border-[#d4d1c8] bg-[#fffdfa] pl-9 pr-3 text-sm outline-none focus:border-[#075344]"
                placeholder="Buscar mesa o jugador"
              />
            </label>
            <button
              type="button"
              onClick={() => setAdvanced((value) => !value)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-bold ${advanced ? 'border-[#075344] bg-[#e7f0ea] text-[#075344]' : 'border-[#d4d1c8] bg-[#fffdfa] text-[#4b5550]'}`}
            >
              <Filter className="size-4" />
              <span className="hidden sm:inline">Filtros</span>
            </button>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#d4d1c8] bg-[#fffdfa] px-3 text-[#4b5550]"
              aria-label="Actualizar mesas"
            >
              <RefreshCw
                className={`size-4 ${loadingRooms ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {modes.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={`h-8 rounded-full border px-3 text-xs font-bold ${mode === item ? 'border-[#075344] bg-[#075344] text-white' : 'border-[#d9d4ca] bg-[#fffdfa] text-[#54605a]'}`}
            >
              {item}
            </button>
          ))}
        </div>
        {advanced ? (
          <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[#ddd8cd] bg-[#edeae2] p-3 text-sm">
            <select
              value={points}
              onChange={(event) =>
                setPoints(event.target.value as PointsFilter)
              }
              className="h-9 rounded-lg border border-[#d5d0c6] bg-white px-2"
            >
              <option value="Todas">Todos los puntos</option>
              <option value="15">15 puntos</option>
              <option value="30">30 puntos</option>
            </select>
            <select
              value={flor}
              onChange={(event) => setFlor(event.target.value as FlorFilter)}
              className="h-9 rounded-lg border border-[#d5d0c6] bg-white px-2"
            >
              <option>Todas</option>
              <option>Con flor</option>
              <option>Sin flor</option>
            </select>
          </div>
        ) : null}
      </section>
      <section
        className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
        aria-live="polite"
      >
        {results.map((room) => (
          <LiveRoomCard
            key={room.id}
            room={room}
            currentUserId={currentUserId}
            pending={roomPendingId === room.id}
            onJoin={(selected) => void joinRoom(selected)}
            onStart={(selected) => void startRoom(selected)}
            onOpenMatch={(matchId) => onMatchStarted(matchId)}
            hasActiveMatch={hasActiveMatch}
            onDelete={
              isDevelopment
                ? (selected) => void deleteRoom(selected)
                : undefined
            }
          />
        ))}
        {!loadingRooms && results.length === 0 ? (
          <p className="col-span-full rounded-xl border border-dashed border-[#cec9bd] p-12 text-center text-[#66706a]">
            No encontramos mesas con esos filtros.
          </p>
        ) : null}
      </section>
      {modal ? (
        <Modal
          kind={modal}
          onClose={() => setModal(null)}
          onRoomCreated={createRoom}
        />
      ) : null}
    </main>
  );
}
