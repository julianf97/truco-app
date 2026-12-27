import { ArrowLeft, LoaderCircle, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../../api/http-client.js';
import {
  createClientActionId,
  executeGameAction,
  getGameEvents,
  getGameState,
  type GameAction,
  type GameCardState,
  type GameMatchPlayer,
  type GameRoundState,
  type GameState,
} from '../../api/game-api.js';
import {
  subscribeToMatchUpdated,
  subscribeToRealtimeConnectionStatus,
  subscribeToRealtimeReconnect,
  type RealtimeConnectionStatus,
} from '../../realtime/socket-client.js';

interface GameTestPageProps {
  matchId: number;
  initialState?: GameState;
  onBack: () => void;
}

interface CallSummary {
  kind: 'envido' | 'truco' | 'flor';
  label: string;
  calls: string[];
  status?: string;
}

function isGameCard(value: unknown): value is GameCardState {
  if (typeof value !== 'object' || value === null) return false;
  const card = value as Record<string, unknown>;
  return typeof card.suit === 'string' && typeof card.value === 'number';
}

function suitLabel(suit: string) {
  const labels: Record<string, string> = {
    bastos: 'Bastos',
    copas: 'Copas',
    espadas: 'Espadas',
    oros: 'Oros',
  };
  return labels[suit] ?? suit;
}

function callLabel(call: string | undefined) {
  const labels: Record<string, string> = {
    envido: 'Envido',
    real_envido: 'Real envido',
    falta_envido: 'Falta envido',
    truco: 'Truco',
    retruco: 'Retruco',
    vale_cuatro: 'Vale cuatro',
    flor: 'Flor',
    contraflor: 'Contraflor',
    contraflor_al_resto: 'Contraflor al resto',
    resolve_flor: 'Resolver flor',
  };
  return call ? (labels[call] ?? call.replaceAll('_', ' ')) : 'Canto';
}

function actionLabel(action: GameAction) {
  if (action.type === 'ABANDON_MATCH') return 'Abandonar partida';
  if (action.type === 'FOLD') return 'Irse al mazo';
  if (action.type.startsWith('RESPOND_'))
    return action.response === 'quiero' ? 'Quiero' : 'No quiero';
  if (
    action.type === 'CALL_ENVIDO' ||
    action.type === 'CALL_TRUCO' ||
    action.type === 'CALL_FLOR'
  )
    return callLabel(action.call);
  return action.type.replaceAll('_', ' ');
}

function errorMessage(error: unknown) {
  return error instanceof ApiError || error instanceof Error
    ? error.message
    : 'No se pudo completar la operación.';
}

function actionKey(action: GameAction) {
  return `${action.type}-${action.cardIndex ?? action.call ?? action.response ?? ''}`;
}

function isNewerOrEqualState(current: GameState | null, next: GameState) {
  return (
    current === null ||
    next.stateVersion > current.stateVersion ||
    (next.stateVersion === current.stateVersion &&
      next.eventSequence >= current.eventSequence)
  );
}

function hasContiguousEvents(
  events: { sequenceNumber: number }[],
  afterSequence: number,
  eventSequence: number,
) {
  return (
    events.every(
      (event, index) => event.sequenceNumber === afterSequence + index + 1,
    ) && eventSequence === afterSequence + events.length
  );
}

function isResponseAction(action: GameAction) {
  return (
    action.type === 'RESPOND_ENVIDO' ||
    action.type === 'RESPOND_TRUCO' ||
    action.type === 'RESPOND_FLOR'
  );
}

function activeRound(rounds: GameRoundState[] | undefined) {
  return (
    rounds?.find((round) => round.status === 'in_progress') ?? rounds?.at(-1)
  );
}

function callSummaries(round: GameRoundState | undefined): CallSummary[] {
  if (!round) return [];
  const summaries: CallSummary[] = [
    {
      kind: 'envido',
      label: 'Envido',
      calls: round.envido?.calls ?? [],
      status: round.envido?.status,
    },
    {
      kind: 'truco',
      label: 'Truco',
      calls: round.truco?.calls ?? [],
      status: round.truco?.status,
    },
    {
      kind: 'flor',
      label: 'Flor',
      calls: round.flor?.calls ?? [],
      status: round.flor?.status,
    },
  ];
  return summaries.filter((call) => call.calls.length > 0);
}

function pendingCallMessage(
  action: GameAction | undefined,
  round: GameRoundState | undefined,
) {
  if (!action || !isResponseAction(action)) return null;
  const calls =
    action.type === 'RESPOND_ENVIDO'
      ? round?.envido?.calls
      : action.type === 'RESPOND_TRUCO'
        ? round?.truco?.calls
        : round?.flor?.calls;
  const latestCall = calls?.at(-1);
  return {
    title: `Te cantaron ${callLabel(latestCall)}`,
    detail:
      calls && calls.length > 1
        ? `Secuencia: ${calls.map(callLabel).join(' + ')}. Elegí si querés aceptar o no.`
        : 'Elegí si querés aceptar o no.',
  };
}

function connectionStatusPresentation(status: RealtimeConnectionStatus) {
  const labels: Record<RealtimeConnectionStatus, string> = {
    connected: 'En tiempo real',
    connecting: 'Conectando',
    reconnecting: 'Reconectando',
    offline: 'Sin conexion',
  };
  const classNames: Record<RealtimeConnectionStatus, string> = {
    connected: 'border-[#79b89b] bg-[#e7f0ea] text-[#075344]',
    connecting: 'border-[#d8bc78] bg-[#fff8e8] text-[#765d2c]',
    reconnecting: 'border-[#d8bc78] bg-[#fff8e8] text-[#765d2c]',
    offline: 'border-[#e4aaa3] bg-[#fff1ef] text-[#a3372e]',
  };

  return { label: labels[status], className: classNames[status] };
}

function formatRemainingTurnTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes)}:${String(remainingSeconds).padStart(2, '0')}`;
}

function statusLabel(status: string | undefined) {
  const labels: Record<string, string> = {
    pending: 'Pendiente de respuesta',
    accepted: 'Aceptado',
    rejected: 'No querido',
    resolved: 'Resuelto',
  };
  return status ? (labels[status] ?? status) : 'Activo';
}

function teamLabel(
  teamId: string | null | undefined,
  ownTeamId: string | undefined,
) {
  if (!teamId) return 'Ningún equipo';
  return teamId === ownTeamId ? 'Tu equipo' : 'El equipo rival';
}

function trickWinnerLabel(
  trick: NonNullable<GameRoundState['tricks']>[number],
  state: GameState | null,
) {
  if (trick.winnerTeamId === null) return 'Parda';

  const playerNames = (trick.winnerPlayerIds ?? [])
    .map(
      (playerId) =>
        state?.players?.find((player) => player.id === playerId)?.username,
    )
    .filter((username): username is string => Boolean(username));

  if (playerNames.length > 0) return `Ganó ${playerNames.join(' y ')}`;

  return `Ganó ${teamLabel(trick.winnerTeamId, state?.teamId)}`;
}

type TableSeat = 'top' | 'left' | 'right' | 'top-left' | 'top-right';

interface SeatedPlayer extends GameMatchPlayer {
  tableSeat: TableSeat;
}

function tableSeatForRelativePosition(
  relativePosition: number,
  playerCount: number,
): TableSeat {
  if (playerCount === 2) return 'top';
  if (playerCount === 4) {
    const seats: TableSeat[] = ['right', 'top', 'left'];
    return seats[relativePosition - 1] ?? 'top';
  }

  const seats: TableSeat[] = [
    'right',
    'top-right',
    'top',
    'top-left',
    'left',
  ];
  return seats[relativePosition - 1] ?? 'top';
}

function tableSeatClassName(tableSeat: TableSeat) {
  const classNames: Record<TableSeat, string> = {
    top: 'col-start-2 row-start-1 self-start justify-self-center',
    left: 'col-start-1 row-start-2 self-center justify-self-start',
    right: 'col-start-3 row-start-2 self-center justify-self-end',
    'top-left': 'col-start-1 row-start-1 self-start justify-self-start',
    'top-right': 'col-start-3 row-start-1 self-start justify-self-end',
  };
  return classNames[tableSeat];
}

function seatedOpponentsAndPartners(
  players: GameMatchPlayer[] | undefined,
  currentPlayerId: string | undefined,
) {
  if (!currentPlayerId || !players?.length) return [];

  const orderedPlayers = [...players].sort(
    (first, second) => first.seatPosition - second.seatPosition,
  );
  const ownPlayer = orderedPlayers.find(
    (player) => player.id === currentPlayerId,
  );
  if (!ownPlayer) return [];

  return orderedPlayers
    .filter((player) => player.id !== currentPlayerId)
    .map((player) => {
      const relativePosition =
        (player.seatPosition - ownPlayer.seatPosition + orderedPlayers.length) %
        orderedPlayers.length;
      return {
        ...player,
        tableSeat: tableSeatForRelativePosition(
          relativePosition,
          orderedPlayers.length,
        ),
      };
    })
    .filter((player): player is SeatedPlayer => player.tableSeat !== undefined);
}

function remainingCardsForPlayer(
  playerId: string,
  round: GameRoundState | undefined,
) {
  const playedCards =
    round?.tricks
      ?.flatMap((trick) => trick.plays)
      .filter((play) => play.playerId === playerId).length ?? 0;
  return Math.max(0, 3 - playedCards);
}

function PlayingCard({
  card,
  hidden = false,
  disabled = false,
  label,
  onClick,
  compact = false,
}: {
  card?: GameCardState;
  hidden?: boolean;
  disabled?: boolean;
  label?: string;
  onClick?: () => void;
  compact?: boolean;
}) {
  const content = hidden ? (
    <span className="text-2xl text-[#c69a50]">♠</span>
  ) : card ? (
    <>
      <span
        className={`text-3xl font-bold ${card.suit === 'copas' || card.suit === 'oros' ? 'text-[#a3372e]' : 'text-[#075344]'}`}
      >
        {card.value}
      </span>
      <span className="mt-1 text-[10px] font-bold text-[#4d5a54]">
        {suitLabel(card.suit)}
      </span>
    </>
  ) : null;
  const sizeClassName = compact
    ? 'h-20 w-14 text-xs sm:h-24 sm:w-[4.5rem]'
    : 'h-28 w-20 sm:h-32 sm:w-24';
  const className = `flex ${sizeClassName} flex-col items-center justify-center rounded-xl border-2 bg-[#fffdfa] px-1 text-center shadow-sm ${hidden ? 'border-[#c69a50] bg-[#075344]' : 'border-[#c69a50]'} ${onClick ? 'transition enabled:hover:-translate-y-1 enabled:hover:shadow-md disabled:cursor-not-allowed disabled:border-[#d8d4ca] disabled:bg-[#ebe9e4] disabled:text-[#7a817c]' : ''}`;
  if (!onClick)
    return (
      <div className={className}>
        {content}
        {label ? (
          <span className="mt-2 text-[10px] font-bold text-[#d8e7df]">
            {label}
          </span>
        ) : null}
      </div>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={className}
    >
      {content}
      <span className="mt-2 text-[10px] font-bold">{label}</span>
    </button>
  );
}

function TablePlayerSeat({
  player,
  ownTeamId,
  cardsLeft,
  currentPlayerId,
}: {
  player: SeatedPlayer;
  ownTeamId: string | undefined;
  cardsLeft: number;
  currentPlayerId: string | null | undefined;
}) {
  const isTeammate = Boolean(player.teamId && player.teamId === ownTeamId);
  const isCurrentPlayer = player.id === currentPlayerId;

  return (
    <div
      className={`w-24 text-center sm:w-32 ${tableSeatClassName(player.tableSeat)}`}
    >
      <p className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-[#dfece5]">
        {player.username}
      </p>
      <p className="mt-0.5 text-[9px] font-semibold text-[#c9dbd3]">
        {isCurrentPlayer
          ? 'Su turno'
          : isTeammate
            ? 'Tu compañero'
            : 'Rival'}
      </p>
      <div className="mt-2 flex justify-center -space-x-7">
        {Array.from({ length: cardsLeft }, (_, index) => (
          <PlayingCard key={index} hidden compact />
        ))}
      </div>
    </div>
  );
}

export default function GameTestPage({
  matchId,
  initialState,
  onBack,
}: GameTestPageProps) {
  const [state, setState] = useState<GameState | null>(initialState ?? null);
  const [loading, setLoading] = useState(!initialState);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<RealtimeConnectionStatus>('connecting');
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const clientActionIds = useRef(new Map<string, string>());
  const actionInFlight = useRef(false);
  const stateVersion = useRef(initialState?.stateVersion ?? 0);
  const eventSequence = useRef(initialState?.eventSequence ?? 0);
  const recoveryTargetSequence = useRef(initialState?.eventSequence ?? 0);
  const recoveryInFlight = useRef<Promise<void> | null>(null);
  const refreshedExpiredDeadline = useRef<string | null>(null);

  const applyConfirmedState = useCallback((next: GameState) => {
    setState((current) =>
      isNewerOrEqualState(current, next) ? next : current,
    );
    stateVersion.current = Math.max(stateVersion.current, next.stateVersion);
    eventSequence.current = Math.max(eventSequence.current, next.eventSequence);
    recoveryTargetSequence.current = Math.max(
      recoveryTargetSequence.current,
      next.eventSequence,
    );
  }, []);

  const refresh = useCallback(
    async ({ preserveError = false } = {}): Promise<GameState | null> => {
      setLoading(true);
      if (!preserveError) setError(null);
      try {
        const response = await getGameState(matchId);
        applyConfirmedState(response.state);
        return response.state;
      } catch (cause) {
        setError(errorMessage(cause));
        return null;
      } finally {
        setLoading(false);
      }
    },
    [applyConfirmedState, matchId],
  );

  const recoverFromRealtime = useCallback(
    async (targetSequence?: number) => {
      if (typeof targetSequence === 'number') {
        recoveryTargetSequence.current = Math.max(
          recoveryTargetSequence.current,
          targetSequence,
        );
      }

      if (recoveryInFlight.current) return recoveryInFlight.current;

      const recovery = (async () => {
        try {
          // A new event can commit between the event timeline request and the
          // private state request. Repeat a bounded number of times to reach
          // the latest sequence observed by this client without overlapping
          // recovery requests.
          for (let attempt = 0; attempt < 3; attempt += 1) {
            const afterSequence = eventSequence.current;
            const eventResponse = await getGameEvents(matchId, afterSequence);
            const stateResponse = await getGameState(matchId);
            applyConfirmedState(stateResponse.state);

            const eventsAreContiguous = hasContiguousEvents(
              eventResponse.events,
              afterSequence,
              eventResponse.eventSequence,
            );
            const requiredSequence = Math.max(
              recoveryTargetSequence.current,
              eventResponse.eventSequence,
            );

            if (
              eventsAreContiguous &&
              eventSequence.current >= requiredSequence
            ) {
              return;
            }
          }

          // The state endpoint remains authoritative even if activity keeps
          // arriving during recovery. The next socket notification retries.
        } catch (cause) {
          setError(errorMessage(cause));
        } finally {
          recoveryInFlight.current = null;
        }
      })();

      recoveryInFlight.current = recovery;
      return recovery;
    },
    [applyConfirmedState, matchId],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(
    () =>
      subscribeToMatchUpdated((notification) => {
        if (
          notification.matchId === matchId &&
          (notification.stateVersion > stateVersion.current ||
            notification.eventSequence > eventSequence.current)
        ) {
          void recoverFromRealtime(notification.eventSequence);
        }
      }),
    [matchId, recoverFromRealtime],
  );

  useEffect(
    () => subscribeToRealtimeReconnect(() => void recoverFromRealtime()),
    [recoverFromRealtime],
  );

  useEffect(
    () => subscribeToRealtimeConnectionStatus(setConnectionStatus),
    [],
  );

  const turnDeadlineAt = state?.turn?.deadlineAt ?? null;
  const remainingTurnSeconds = useMemo(() => {
    if (!turnDeadlineAt) return null;
    const deadline = Date.parse(turnDeadlineAt);
    if (Number.isNaN(deadline)) return null;
    return Math.max(0, Math.ceil((deadline - currentTime) / 1000));
  }, [currentTime, turnDeadlineAt]);

  useEffect(() => {
    if (!turnDeadlineAt) return undefined;

    const updateClock = () => setCurrentTime(Date.now());
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, [turnDeadlineAt]);

  useEffect(() => {
    if (
      !turnDeadlineAt ||
      remainingTurnSeconds !== 0 ||
      refreshedExpiredDeadline.current === turnDeadlineAt
    ) {
      return;
    }

    // The deadline belongs to the server. This is only a one-time recovery
    // fetch in case a real-time update was missed; it never resolves, folds,
    // or otherwise mutates the match from the browser.
    refreshedExpiredDeadline.current = turnDeadlineAt;
    void refresh({ preserveError: true });
  }, [refresh, remainingTurnSeconds, turnDeadlineAt]);

  const actions = useMemo(() => state?.availableActions ?? [], [state]);
  const hand = useMemo(
    () => (Array.isArray(state?.hand) ? state.hand.filter(isGameCard) : []),
    [state],
  );
  const round = useMemo(() => activeRound(state?.rounds), [state?.rounds]);
  const roundHistory = useMemo(
    () => state?.roundHistory ?? state?.rounds ?? [],
    [state?.roundHistory, state?.rounds],
  );
  const finishedRounds = useMemo(
    () => roundHistory.filter((item) => item.status === 'finished'),
    [roundHistory],
  );
  const currentRoundNumber = useMemo(
    () =>
      Math.max(
        1,
        roundHistory.findIndex((item) => item.status === 'in_progress') + 1,
      ),
    [roundHistory],
  );
  const calls = useMemo(() => callSummaries(round), [round]);
  const responseActions = useMemo(
    () => actions.filter(isResponseAction),
    [actions],
  );
  const callActions = useMemo(
    () =>
      actions.filter(
        (action) =>
          action.type !== 'PLAY_CARD' &&
          action.type !== 'FOLD' &&
          action.type !== 'ABANDON_MATCH' &&
          !isResponseAction(action),
      ),
    [actions],
  );
  const foldAction = useMemo(
    () => actions.find((action) => action.type === 'FOLD'),
    [actions],
  );
  const abandonAction = useMemo(
    () => actions.find((action) => action.type === 'ABANDON_MATCH'),
    [actions],
  );
  const responseMessage = useMemo(
    () => pendingCallMessage(responseActions[0], round),
    [responseActions, round],
  );
  const playableCardIndexes = useMemo(
    () =>
      new Set(
        actions
          .filter((action) => action.type === 'PLAY_CARD')
          .map((action) => action.cardIndex)
          .filter((index): index is number => typeof index === 'number'),
      ),
    [actions],
  );
  const currentTrick = round?.tricks?.at(-1);
  const tableCards = currentTrick?.plays ?? [];
  const completedTricks = (round?.tricks ?? []).filter(
    (trick) => trick !== currentTrick && trick.plays.length > 0,
  );
  const playerId = state?.playerId;
  const isAbandoned = typeof state?.abandonedPlayerId === 'string';
  const abandonedByCurrentPlayer = state?.abandonedPlayerId === playerId;
  const isFinished = state?.status === 'finished';
  const seatedPlayers = useMemo(
    () => seatedOpponentsAndPartners(state?.players, playerId),
    [playerId, state?.players],
  );
  const isOwnTurn =
    round?.currentPlayerId === playerId && playableCardIndexes.size > 0;
  const turnMessage = isAbandoned
    ? abandonedByCurrentPlayer
      ? 'Abandonaste la partida'
      : 'El rival abandono la partida'
    : isFinished
      ? 'La partida finalizo'
      : responseMessage
        ? responseMessage.title
        : isOwnTurn
          ? 'Es tu turno'
          : 'Esperando jugada del rival';
  const connectionPresentation = connectionStatusPresentation(connectionStatus);
  const turnTimerLabel =
    remainingTurnSeconds === null
      ? null
      : remainingTurnSeconds === 0
        ? 'Tiempo agotado'
        : `Tiempo: ${formatRemainingTurnTime(remainingTurnSeconds)}`;

  const submitAction = async (action: GameAction) => {
    if (actionInFlight.current || pendingAction) return;
    if (!state || !Number.isInteger(state.stateVersion)) {
      setError(
        'No se pudo determinar la versión actual de la partida. Actualizá el estado.',
      );
      return;
    }

    const key = actionKey(action);
    const requestKey = `${String(state.stateVersion)}:${key}`;
    const clientActionId =
      clientActionIds.current.get(requestKey) ?? createClientActionId();
    clientActionIds.current.set(requestKey, clientActionId);
    actionInFlight.current = true;
    setPendingAction(key);
    setError(null);
    try {
      const response = await executeGameAction(
        matchId,
        clientActionId,
        state.stateVersion,
        action,
      );
      clientActionIds.current.clear();
      applyConfirmedState(response.state);
      if (action.type === 'ABANDON_MATCH') onBack();
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.code === 'MATCH_STATE_VERSION_CONFLICT'
      ) {
        clientActionIds.current.clear();
        const refreshedState = await refresh({ preserveError: true });
        setError(
          refreshedState
            ? 'La partida cambió mientras enviabas la jugada. Actualizamos la mesa con el estado confirmado.'
            : 'La partida cambió mientras enviabas la jugada. No se pudo actualizar el estado.',
        );
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      actionInFlight.current = false;
      setPendingAction(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1080px] px-4 pb-28 pt-7 md:px-7 md:pb-10 md:pt-9 lg:px-10">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dcd7cd] pb-5">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#075344] hover:underline"
          >
            <ArrowLeft className="size-4" />
            Volver a mesas
          </button>
          <h1 className="mt-2 text-3xl font-bold text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif]">
            Mesa #{matchId}
          </h1>
          <p className="mt-1 text-sm text-[#5f6963]">
            Partida a {String(state?.targetScore ?? 30)} puntos - el estado se
            sincroniza en tiempo real.
          </p>
          <span
            role="status"
            aria-live="polite"
            className={`mt-3 inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${connectionPresentation.className}`}
          >
            {connectionPresentation.label}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading || pendingAction !== null}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#0a604d] bg-[#f7f4ee] px-4 text-sm font-bold text-[#075344] disabled:opacity-60"
        >
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar mesa
        </button>
      </header>
      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-[#e4aaa3] bg-[#fff1ef] p-3 text-sm text-[#a3372e]"
        >
          {error}
        </p>
      ) : null}

      <section className="mt-5 overflow-hidden rounded-3xl border border-[#d3cec2] bg-[#075344] p-4 shadow-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0bd77]">
              {isFinished ? 'Partida finalizada' : 'Partida en curso'}
            </p>
            <p className="mt-1 text-lg font-bold">{turnMessage}</p>
            {turnTimerLabel ? (
              <p
                role="timer"
                aria-live="polite"
                className={`mt-2 text-sm font-bold ${remainingTurnSeconds === 0 ? 'text-[#f5c5bd]' : 'text-[#e0bd77]'}`}
              >
                {turnTimerLabel}
                {remainingTurnSeconds === 0
                  ? ' - verificando el estado confirmado'
                  : ''}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {(state?.scores ?? []).map((score) => (
              <div
                key={score.teamId}
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-center"
              >
                <span className="block text-[10px] font-bold uppercase text-[#dfece5]">
                  {score.teamId === state?.teamId ? 'Tu equipo' : 'Rival'}
                </span>
                <strong className="text-xl">{String(score.score)}</strong>
              </div>
            ))}
            {loading ? (
              <LoaderCircle className="size-5 animate-spin text-[#e0bd77]" />
            ) : null}
          </div>
        </div>
        {isFinished && !isAbandoned ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d8bc78] bg-[#fff8e8] p-3 text-sm text-[#5f430d]">
            <span className="font-semibold">
              La mesa se cerró. Podés revisar el resultado y el historial de la partida en esta pantalla.
            </span>
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg border border-[#b7873d] bg-[#fffdfa] px-3 py-1.5 text-sm font-bold text-[#5f430d]"
            >
              Volver a mesas
            </button>
          </div>
        ) : null}
        {isAbandoned ? (
          <p className="mt-4 rounded-xl border border-[#e0bd77] bg-[#fff8e8] p-3 text-sm font-semibold text-[#5f430d]">
            {abandonedByCurrentPlayer
              ? 'Abandonaste la partida. El equipo rival gano por abandono.'
              : 'El rival abandono la partida. Tu equipo gano por abandono.'}
          </p>
        ) : null}
        <div className="mt-5 rounded-2xl border border-[#0c6956] bg-[#064638] p-4 shadow-inner sm:p-6">
          <div className="mx-auto grid min-h-[25rem] max-w-4xl grid-cols-3 grid-rows-[auto_minmax(12rem,1fr)_auto] gap-3 rounded-2xl border border-white/15 bg-[#05392e] p-3 sm:min-h-[30rem] sm:p-5">
            {seatedPlayers.map((player) => (
              <TablePlayerSeat
                key={player.id}
                player={player}
                ownTeamId={state?.teamId}
                currentPlayerId={round?.currentPlayerId}
                cardsLeft={remainingCardsForPlayer(player.id, round)}
              />
            ))}
            <div className="col-start-2 row-start-2 flex min-h-32 min-w-0 items-center justify-center self-center rounded-2xl border border-white/10 bg-[#064638] p-3">
              {tableCards.length > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {tableCards.map((play) => {
                    const player = state?.players?.find(
                      (candidate) => candidate.id === play.playerId,
                    );
                    return (
                      <div
                        key={`${play.playerId}-${play.card.suit}-${String(play.card.value)}`}
                      >
                        <PlayingCard card={play.card} compact />
                        <p className="mt-1 max-w-16 truncate text-center text-[9px] font-semibold text-[#dfece5]">
                          {player?.username ?? 'Jugador'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <span className="text-center text-xs text-[#c9dbd3]">
                  Las cartas jugadas aparecerán acá.
                </span>
              )}
            </div>
          </div>
          {completedTricks.length > 0 ? (
            <div className="mx-auto mt-4 max-w-2xl border-t border-white/15 pt-4">
              <p className="text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#dfece5]">
                Cartas ya jugadas
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {completedTricks.map((trick, index) => {
                  const rivalPlays = trick.plays.filter(
                    (play) => play.playerId !== playerId,
                  );
                  const ownPlay = trick.plays.find(
                    (play) => play.playerId === playerId,
                  );
                  return (
                    <div
                      key={`trick-${String(index)}`}
                      className="rounded-xl border border-white/10 bg-[#05392e] p-3"
                    >
                      <p className="text-center text-[10px] font-bold uppercase tracking-[0.12em] text-[#c9dbd3]">
                        Baza {String(index + 1)} · {trickWinnerLabel(trick, state)}
                      </p>
                      <div className="mt-2 flex min-h-24 flex-wrap items-center justify-center gap-2">
                        {rivalPlays.map((play, playIndex) => (
                          <PlayingCard
                            key={`${play.playerId}-${play.card.suit}-${String(play.card.value)}-${String(playIndex)}`}
                            card={play.card}
                            compact
                          />
                        ))}
                        {ownPlay ? (
                          <PlayingCard card={ownPlay.card} compact />
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div className="mt-6 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#dfece5]">
              Tu mano
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              {hand.map((card, index) => {
                const playable = playableCardIndexes.has(index);
                const action: GameAction = {
                  type: 'PLAY_CARD',
                  cardIndex: index,
                };
                const key = actionKey(action);
                return (
                  <PlayingCard
                    key={`${card.suit}-${String(card.value)}-${String(index)}`}
                    card={card}
                    disabled={!playable || pendingAction !== null}
                    onClick={() => void submitAction(action)}
                    label={
                      pendingAction === key
                        ? 'Jugando…'
                        : playable
                          ? 'Jugar'
                          : 'Esperando'
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold text-white">
            Tu envido:{' '}
            {typeof state?.envidoPoints === 'number'
              ? `${String(state.envidoPoints)} tantos`
              : 'sin datos'}
          </span>
          {typeof state?.florPoints === 'number' ? (
            <span className="rounded-lg bg-[#f5dfaa] px-3 py-2 text-sm font-bold text-[#5f430d]">
              Tenés flor: {String(state.florPoints)} tantos
            </span>
          ) : null}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-[#dcd7cd] bg-[#fffdfa] p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#032c23]">
              Registro de la partida
            </h2>
            <p className="mt-1 text-sm text-[#65706a]">
              Los puntos se anotan por equipo, no por jugador individual.
            </p>
          </div>
          <span className="rounded-lg bg-[#e7f0ea] px-3 py-1 text-xs font-bold text-[#075344]">
            Mano {String(currentRoundNumber)} en curso
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(state?.scores ?? []).map((score) => (
            <div
              key={score.teamId}
              className="rounded-xl border border-[#e1dacd] bg-[#faf7f1] px-4 py-3"
            >
              <span className="text-xs font-bold uppercase tracking-wide text-[#65706a]">
                {teamLabel(score.teamId, state?.teamId)}
              </span>
              <strong className="mt-1 block text-2xl text-[#032c23]">
                {String(score.score)} puntos
              </strong>
            </div>
          ))}
        </div>

        {finishedRounds.length > 0 ? (
          <ol className="mt-4 space-y-3 border-l-2 border-[#d8bc78] pl-4">
            {[...finishedRounds].reverse().map((finishedRound, index) => {
              const roundNumber = finishedRounds.length - index;
              const ownTricks = (finishedRound.tricks ?? []).filter(
                (trick) => trick.winnerTeamId === state?.teamId,
              ).length;
              const rivalTricks = (finishedRound.tricks ?? []).filter(
                (trick) =>
                  trick.winnerTeamId !== null &&
                  trick.winnerTeamId !== state?.teamId,
              ).length;
              const tiedTricks = (finishedRound.tricks ?? []).filter(
                (trick) =>
                  trick.winnerTeamId === null && trick.plays.length > 0,
              ).length;
              const roundCalls = callSummaries(finishedRound);
              return (
                <li
                  key={`round-log-${String(roundNumber)}`}
                  className="rounded-xl border border-[#e1dacd] bg-[#faf7f1] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#65706a]">
                      Mano {String(roundNumber)}
                    </span>
                    <strong className="text-sm text-[#075344]">
                      {finishedRound.winnerTeamId
                        ? `Ganó ${teamLabel(finishedRound.winnerTeamId, state?.teamId)}`
                        : 'Mano sin ganador'}
                    </strong>
                  </div>
                  <p className="mt-2 text-sm text-[#46544d]">
                    Bazas: tu equipo {String(ownTricks)} · rival{' '}
                    {String(rivalTricks)}
                    {tiedTricks > 0 ? ` · pardas ${String(tiedTricks)}` : ''}
                  </p>
                  {roundCalls.length > 0 ? (
                    <p className="mt-1 text-sm text-[#65706a]">
                      Cantos:{' '}
                      {roundCalls
                        .map(
                          (item) =>
                            `${item.label}: ${item.calls.map(callLabel).join(' + ')}`,
                        )
                        .join(' · ')}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-[#65706a]">
            Todavía no terminó ninguna mano. Cuando finalice una, vas a ver acá
            quién ganó, las bazas y los cantos realizados.
          </p>
        )}
      </section>

      {calls.length > 0 ? (
        <section className="mt-5 rounded-2xl border border-[#dcd7cd] bg-[#fffdfa] p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#032c23]">
            Cantos de la mano
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {calls.map((call) => (
              <div
                key={call.kind}
                className="rounded-xl border border-[#e1dacd] bg-[#faf7f1] px-3 py-2 text-sm"
              >
                <strong className="text-[#032c23]">{call.label}: </strong>
                <span className="text-[#46544d]">
                  {call.calls.map(callLabel).join(' + ')} ·{' '}
                  {statusLabel(call.status)}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-5 rounded-2xl border border-[#dcd7cd] bg-[#fffdfa] p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#032c23]">
          {responseMessage ? 'Canto pendiente' : 'Acciones de la mano'}
        </h2>
        {responseMessage ? (
          <div className="mt-3 rounded-xl border border-[#d8bc78] bg-[#fff8e8] p-4">
            <p className="font-bold text-[#5f430d]">{responseMessage.title}</p>
            <p className="mt-1 text-sm text-[#765d2c]">
              {responseMessage.detail}
            </p>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {responseActions.map((action, index) => {
            const key = actionKey(action);
            return (
              <button
                key={`${key}-${index}`}
                type="button"
                disabled={pendingAction !== null}
                onClick={() => void submitAction(action)}
                className="min-h-10 rounded-lg bg-linear-to-b from-[#00513f] to-[#003b2d] px-4 text-sm font-bold text-white shadow-sm hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingAction === key ? 'Enviando…' : actionLabel(action)}
              </button>
            );
          })}
          {callActions.map((action, index) => {
            const key = actionKey(action);
            return (
              <button
                key={`${key}-${index}`}
                type="button"
                disabled={pendingAction !== null}
                onClick={() => void submitAction(action)}
                className="min-h-10 rounded-lg border border-[#0a604d] bg-[#f7f4ee] px-4 text-sm font-bold text-[#075344] shadow-sm hover:bg-[#e7f0ea] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingAction === key ? 'Enviando…' : actionLabel(action)}
              </button>
            );
          })}
          {foldAction ? (
            <button
              type="button"
              disabled={pendingAction !== null}
              onClick={() => void submitAction(foldAction)}
              className="min-h-10 rounded-lg border border-[#b66057] bg-[#fff7f5] px-4 text-sm font-bold text-[#9d352c] hover:bg-[#ffebe7] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'FOLD-' ? 'Enviando…' : 'Irse al mazo'}
            </button>
          ) : null}
          {abandonAction ? (
            <button
              type="button"
              disabled={pendingAction !== null}
              onClick={() => {
                if (
                  window.confirm(
                    '¿Querés abandonar la partida? Tu equipo perderá inmediatamente por abandono.',
                  )
                ) {
                  void submitAction(abandonAction);
                }
              }}
              className="min-h-10 rounded-lg border border-[#8f3029] bg-[#8f3029] px-4 text-sm font-bold text-white hover:bg-[#74241f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'ABANDON_MATCH-'
                ? 'Abandonando…'
                : 'Abandonar partida'}
            </button>
          ) : null}
        </div>
        {responseActions.length === 0 &&
        callActions.length === 0 &&
        !foldAction &&
        !abandonAction ? (
          <p className="mt-3 text-sm text-[#65706a]">
            No hay acciones disponibles. Actualizá luego de que juegue el rival.
          </p>
        ) : null}
      </section>
    </main>
  );
}
