import { Card } from './card.entity.js';

import { Deck } from './deck.entity.js';

import { Player } from './player.entity.js';

import { Round } from './round.entity.js';

import { Team } from './team.entity.js';

import { CallResponse } from '../enums/call-response.enum.js';

import { FlorCall } from '../enums/flor-call.enum.js';

import { MatchStatus } from '../enums/match-status.enum.js';

import { RoundMode } from '../enums/round-mode.enum.js';

import { GameEngineError } from '../errors/game-engine.error.js';

import { PuntaYHachaRules } from '../rules/punta-y-hacha.rules.js';

import { FlorRules } from '../rules/flor.rules.js';

import { EnvidoRules } from '../rules/envido.rules.js';

import type { DomainEvent } from '../types/domain-event.type.js';

import type { GameAction } from '../types/game-action.type.js';

import type {
  CardState,
  PrivateMatchState,
  PublicMatchState,
  RoundState,
} from '../types/game-state.type.js';

import type { MatchConfig } from '../types/match-config.type.js';

export class Match {
  private readonly seats: readonly Player[];

  private readonly events: DomainEvent[] = [];

  private readonly rounds: Round[] = [];

  private abandonedPlayerId: string | null = null;

  private activeRounds: Round[] = [];

  private status: MatchStatus = MatchStatus.PENDING;

  private winner: Team | null = null;

  private dealerIndex = 0;

  private previousMode: RoundMode | null = null;

  // Inicializa una partida y valida la configuración estructural de los equipos.

  public constructor(
    public readonly id: string,

    public readonly teamA: Team,

    public readonly teamB: Team,

    public readonly config: MatchConfig,
  ) {
    this.validateConfiguration();

    this.seats = this.createSeats();
  }

  // Verifica los identificadores, los participantes y las variantes compatibles.

  private validateConfiguration(): void {
    if (!this.id.trim())
      throw new GameEngineError('INVALID_MATCH', 'The match id is required');

    if (this.teamA.id === this.teamB.id)
      throw new GameEngineError('INVALID_TEAMS', 'Teams must be different');

    if (this.config.targetScore !== 15 && this.config.targetScore !== 30)
      throw new GameEngineError(
        'INVALID_CONFIG',
        'Target score must be 15 or 30',
      );

    const countA = this.teamA.getPlayerCount();

    const countB = this.teamB.getPlayerCount();

    if (countA !== countB || ![1, 2, 3].includes(countA))
      throw new GameEngineError(
        'INVALID_PLAYERS',
        'Matches require one, two or three players per team',
      );

    const ids = [...this.teamA.getPlayers(), ...this.teamB.getPlayers()].map(
      (player) => player.id,
    );

    if (new Set(ids).size !== ids.length)
      throw new GameEngineError('INVALID_PLAYERS', 'Player ids must be unique');

    if (this.config.puntaYHachaEnabled && countA !== 3)
      throw new GameEngineError(
        'INVALID_CONFIG',
        'Punta y Hacha requires six players',
      );
  }

  // Construye el orden circular alternando integrantes de ambos equipos.

  private createSeats(): readonly Player[] {
    const seats: Player[] = [];

    const playersA = this.teamA.getPlayers();

    const playersB = this.teamB.getPlayers();

    for (let index = 0; index < playersA.length; index += 1) {
      seats.push(playersA[index]!, playersB[index]!);
    }

    return seats;
  }

  // Inicia la partida y crea el primer conjunto de rondas.

  public start(): void {
    if (this.status !== MatchStatus.PENDING)
      throw new GameEngineError(
        'INVALID_MATCH_STATE',
        'The match cannot be started',
      );

    this.status = MatchStatus.IN_PROGRESS;

    this.events.push({ type: 'MATCH_STARTED', matchId: this.id });

    this.startNextRounds();
  }

  // Calcula la modalidad que corresponde a la siguiente mano.

  private getNextMode(): RoundMode {
    return PuntaYHachaRules.getNextMode(
      this.config.puntaYHachaEnabled,

      this.seats.length,

      [this.teamA.getScore(), this.teamB.getScore()],

      this.config.targetScore,

      this.previousMode,
    );
  }

  // Inicia una redonda o los tres enfrentamientos independientes de Punta y Hacha.

  private startNextRounds(): void {
    const mode = this.getNextMode();

    this.previousMode = mode;

    const manoOrder = this.getOrderFromMano();

    if (mode === RoundMode.REDONDA) {
      const round = this.createRound(mode, manoOrder);

      round.start();

      this.activeRounds = [round];

      this.rounds.push(round);
    } else {
      const deck = new Deck(this.config.random);

      deck.shuffle();

      this.activeRounds = [0, 1, 2].map((index) => {
        const round = this.createRound(
          mode,
          [manoOrder[index * 2]!, manoOrder[index * 2 + 1]!],
          deck,
          false,
        );

        round.start();

        this.rounds.push(round);

        return round;
      });
    }

    this.events.push({
      type: 'ROUND_STARTED',
      mode,
      roundCount: this.activeRounds.length,
    });
  }

  // Crea una ronda usando el orden de mano recibido y, si aplica, un mazo compartido.

  private createRound(
    mode: RoundMode,
    playerOrder: readonly Player[],
    deck?: Deck,
    shuffleDeck = true,
  ): Round {
    return new Round(
      this.teamA,
      this.teamB,
      mode,
      this.config.targetScore,
      this.config.florEnabled,
      {
        deck: deck ?? new Deck(this.config.random),

        playerOrder,

        shuffleDeck,
      },
    );
  }

  // Devuelve el orden circular empezando por el jugador mano de la próxima mano.

  private getOrderFromMano(): readonly Player[] {
    const manoIndex = (this.dealerIndex + 1) % this.seats.length;

    return [...this.seats.slice(manoIndex), ...this.seats.slice(0, manoIndex)];
  }

  // Ejecuta una acción tipada sin aceptar operaciones posteriores al cierre de la partida.

  public execute(action: GameAction): void {
    if (this.status !== MatchStatus.IN_PROGRESS)
      throw new GameEngineError(
        'INVALID_MATCH_STATE',
        'The match is not in progress',
      );

    if (action.type === 'ABANDON_MATCH') {
      this.forfeit(action.playerId);
      return;
    }

    const round = this.getActiveRoundForPlayer(action.playerId);

    this.executeRoundAction(round, action);

    this.emitActionEvent(action);

    this.advanceFinishedRounds();
  }

  // Busca la ronda activa e independiente a la que pertenece el jugador.

  private getActiveRoundForPlayer(playerId: string): Round {
    const matches = this.activeRounds.filter((round) =>
      round.getPlayers().some((player) => player.id === playerId),
    );

    if (matches.length !== 1)
      throw new GameEngineError(
        'INVALID_PLAYER',
        'The player is not active in this match',
      );

    return matches[0]!;
  }

  // Delega la acción al agregado Round, que conserva las validaciones reglamentarias.

  private executeRoundAction(round: Round, action: GameAction): void {
    switch (action.type) {
      case 'PLAY_CARD':
        round.playCard(action.playerId, action.cardIndex);
        return;

      case 'CALL_ENVIDO':
        round.callEnvido(action.playerId, action.call);
        return;

      case 'CALL_TRUCO':
        round.callTruco(action.playerId, action.call);
        return;

      case 'CALL_FLOR':
        round.callFlor(action.playerId, action.call);
        return;

      case 'RESPOND_ENVIDO':
        round.respondEnvido(action.playerId, action.response);
        return;

      case 'RESPOND_TRUCO':
        round.respondTruco(action.playerId, action.response);
        return;

      case 'RESPOND_FLOR':
        round.respondFlor(action.playerId, action.response);
        return;

      case 'FOLD':
        round.fold(action.playerId);
        return;
    }
  }

  // Registra un evento de dominio serializable para los consumidores del motor.

  private emitActionEvent(action: GameAction): void {
    if (action.type === 'PLAY_CARD')
      this.events.push({ type: 'CARD_PLAYED', playerId: action.playerId });
    else if (action.type === 'FOLD')
      this.events.push({ type: 'PLAYER_FOLDED', playerId: action.playerId });
    else if (
      action.type === 'RESPOND_ENVIDO' ||
      action.type === 'RESPOND_TRUCO' ||
      action.type === 'RESPOND_FLOR'
    ) {
      this.events.push({
        type: 'BET_RESPONDED',
        playerId: action.playerId,
        response: action.response,
      });
    } else if (
      action.type === 'CALL_ENVIDO' ||
      action.type === 'CALL_TRUCO' ||
      action.type === 'CALL_FLOR'
    ) {
      this.events.push({
        type: 'CALL_MADE',
        playerId: action.playerId,
        call: action.call,
      });
    }
  }

  // Finaliza la partida apenas un equipo alcanza el tanteador. El estado
  // terminal del Match bloquea las subrondas hermanas de Punta y Hacha.

  private advanceFinishedRounds(): void {
    const winner = this.getWinningTeam();

    if (winner) {
      this.emitFinishedRoundEvents();

      this.winner = winner;

      this.status = MatchStatus.FINISHED;

      this.events.push({ type: 'MATCH_FINISHED', winnerTeamId: winner.id });

      return;
    }

    if (!this.activeRounds.every((round) => round.isFinished())) return;

    this.emitFinishedRoundEvents();

    this.dealerIndex = (this.dealerIndex + 1) % this.seats.length;

    this.startNextRounds();
  }

  // Registra las rondas efectivamente resueltas antes de avanzar o cerrar.
  private emitFinishedRoundEvents(): void {
    for (const round of this.activeRounds.filter((round) => round.isFinished()))
      this.events.push({
        type: 'ROUND_FINISHED',
        winnerTeamId: round.getWinner()?.id ?? null,
      });
  }

  // Abandonment is a forfeit: the opposing team wins without changing scores.

  public forfeit(playerId: string): void {
    if (this.status !== MatchStatus.IN_PROGRESS)
      throw new GameEngineError(
        'INVALID_MATCH_STATE',
        'The match cannot be forfeited',
      );

    const abandoningTeam = this.getTeamForPlayer(playerId);
    const winner = abandoningTeam === this.teamA ? this.teamB : this.teamA;

    this.abandonedPlayerId = playerId;
    this.winner = winner;
    this.status = MatchStatus.FINISHED;
    this.events.push({
      type: 'MATCH_ABANDONED',
      playerId,
      winnerTeamId: winner.id,
    });
  }

  // Devuelve las acciones legales visibles para un jugador sin exponer información rival.

  public getAvailableActions(playerId: string): GameAction[] {
    if (this.status !== MatchStatus.IN_PROGRESS) return [];

    let round: Round;

    try {
      round = this.getActiveRoundForPlayer(playerId);
    } catch {
      return [];
    }

    const abandonAction: GameAction = { type: 'ABANDON_MATCH', playerId };
    if (round.hasPlayerFolded(playerId) || round.isFinished()) {
      return [abandonAction];
    }

    const team = this.getTeamForPlayer(playerId);

    const actions: GameAction[] = [{ type: 'FOLD', playerId }, abandonAction];

    if (round.hasPendingEnvido()) {
      if (round.getEnvidoRespondingTeamId() === team.id) {
        actions.push(...this.responses(playerId, 'RESPOND_ENVIDO'));
      }

      actions.push(...this.envidoCallActions(round, playerId));

      return actions;
    }

    if (round.hasPendingTruco()) {
      if (round.getTrucoRespondingTeamId() === team.id) {
        actions.push(...this.responses(playerId, 'RESPOND_TRUCO'));
      }

      actions.push(...this.trucoCallActions(round, playerId));
      actions.push(...this.envidoCallActions(round, playerId));

      return actions;
    }

    if (round.hasPendingFlor()) {
      actions.push(...this.getFlorActions(round, playerId));

      return actions;
    }

    if (round.getCurrentPlayer().id === playerId)
      actions.push(...this.cardActions(playerId, this.getPlayer(playerId)));

    actions.push(...this.trucoCallActions(round, playerId));
    actions.push(...this.envidoCallActions(round, playerId));

    return actions;
  }

  // Construye las respuestas binarias para una apuesta pendiente.

  private responses(
    playerId: string,
    kind: 'RESPOND_ENVIDO' | 'RESPOND_TRUCO' | 'RESPOND_FLOR',
  ): GameAction[] {
    return [CallResponse.QUIERO, CallResponse.NO_QUIERO].map((response) => ({
      type: kind,
      playerId,
      response,
    })) as GameAction[];
  }

  // Construye los cantos de Envido validados por la ronda.
  private envidoCallActions(round: Round, playerId: string): GameAction[] {
    return round.getAvailableEnvidoCalls(playerId).map((call) => ({
      type: 'CALL_ENVIDO' as const,
      playerId,
      call,
    }));
  }

  // Construye los cantos de Truco validados por la ronda.
  private trucoCallActions(round: Round, playerId: string): GameAction[] {
    return round.getAvailableTrucoCalls(playerId).map((call) => ({
      type: 'CALL_TRUCO' as const,
      playerId,
      call,
    }));
  }

  // Calcula las opciones públicas relacionadas con Flor para el jugador correspondiente.

  private getFlorActions(
    round: Round,
    playerId: string,
  ): GameAction[] {
    const actions: GameAction[] = [];

    if (round.canRespondFlor(playerId)) {
      actions.push(...this.responses(playerId, 'RESPOND_FLOR'));
    }

    const calls: FlorCall[] = [];

    if (round.canDeclareFlor(playerId)) {
      calls.push(FlorCall.FLOR);
    }

    if (round.canResolveSimpleFlor(playerId)) {
      calls.push(FlorCall.RESOLVE_FLOR);
    }

    calls.push(...round.getAvailableFlorRaises(playerId));

    actions.push(...calls.map((call) => ({
      type: 'CALL_FLOR' as const,
      playerId,
      call,
    })));

    return actions;
  }

  // Convierte las cartas privadas restantes del jugador en acciones de juego.

  private cardActions(playerId: string, player: Player): GameAction[] {
    return player
      .getHand()
      .map((_, cardIndex) => ({ type: 'PLAY_CARD', playerId, cardIndex }));
  }

  // Ubica el jugador validando que forme parte de la partida.

  private getPlayer(playerId: string): Player {
    const player = this.seats.find((candidate) => candidate.id === playerId);

    if (!player)
      throw new GameEngineError(
        'INVALID_PLAYER',
        'The player does not belong to this match',
      );

    return player;
  }

  // Devuelve el equipo al que pertenece un jugador de la partida.

  private getTeamForPlayer(playerId: string): Team {
    if (this.teamA.hasPlayer(playerId)) return this.teamA;

    if (this.teamB.hasPlayer(playerId)) return this.teamB;

    throw new GameEngineError(
      'INVALID_PLAYER',
      'The player does not belong to this match',
    );
  }

  // Construye el estado público serializable sin cartas privadas ni estado del mazo.

  public getPublicState(): PublicMatchState {
    const current = this.activeRounds[0] ?? null;

    return {
      id: this.id,
      status: this.status,
      mode: current?.mode ?? null,
      targetScore: this.config.targetScore,

      scores: [
        { teamId: this.teamA.id, score: this.teamA.getScore() },
        { teamId: this.teamB.id, score: this.teamB.getScore() },
      ],

      dealerPlayerId:
        this.status === MatchStatus.PENDING
          ? null
          : (this.seats[this.dealerIndex]?.id ?? null),

      manoPlayerId: current?.getPlayers()[0]?.id ?? null,
      winnerTeamId: this.winner?.id ?? null,
      abandonedPlayerId: this.abandonedPlayerId,

      rounds: this.activeRounds.map((round) => this.toRoundState(round)),
    };
  }

  // Construye el estado privado de un jugador, limitándolo estrictamente a su mano.

  public getPrivateState(playerId: string): PrivateMatchState {
    const player = this.getPlayer(playerId);

    const originalHand = player.getOriginalHand();

    return {
      ...this.getPublicState(),
      playerId,
      teamId: this.getTeamForPlayer(playerId).id,
      hand: player.getHand().map((card) => this.toCardState(card)),
      envidoPoints: EnvidoRules.calculate(originalHand),
      florPoints: FlorRules.hasFlor(originalHand)
        ? FlorRules.calculate(originalHand)
        : null,
      availableActions: this.getAvailableActions(playerId),
      roundHistory: this.getRoundStates(),
    };
  }

  /** Returns the complete round history as serializable state. */
  public getRoundStates(): readonly RoundState[] {
    return this.rounds.map((round) => this.toRoundState(round));
  }

  /** Returns the stable history position of the active round for a player. */
  public getActiveRoundNumberForPlayer(playerId: string): number {
    const round = this.getActiveRoundForPlayer(playerId);
    const roundIndex = this.rounds.indexOf(round);

    if (roundIndex < 0)
      throw new GameEngineError(
        'INVALID_MATCH_STATE',
        'The active round is missing from the match history',
      );

    return roundIndex + 1;
  }

  // Proyecta una ronda a un DTO público sin referencias mutables a las entidades internas.

  private toRoundState(round: Round): RoundState {
    return {
      status: round.getStatus(),
      mode: round.mode,
      manoPlayerId: round.getPlayers()[0]!.id,

      currentPlayerId: round.isFinished() ? null : round.getCurrentPlayer().id,

      winnerTeamId: round.getWinner()?.id ?? null,

      tricks: round.getTricks().map((trick) => ({
        plays: trick.getPlays().map((play) => ({
          playerId: play.player.id,
          card: this.toCardState(play.card),
        })),
        winnerTeamId: trick.isFinished()
          ? (trick.getWinningTeam()?.id ?? null)
          : null,
        winnerPlayerIds: trick.isFinished() && !trick.isDraw()
          ? trick.getWinningPlayers().map((player) => player.id)
          : [],
      })),

      envido: {
        status: round.getEnvidoStatus(),
        calls: round.getEnvidoCalls(),
        respondingTeamId: round.getEnvidoRespondingTeamId(),
      },

      truco: {
        status: round.getTrucoStatus(),
        calls: round.getTrucoCalls(),
        respondingTeamId: round.getTrucoRespondingTeamId(),
      },

      flor: {
        status: round.getFlorStatus(),
        calls: round.getFlorCalls(),
        respondingTeamId: round.getFlorRespondingTeamId(),
      },
    };
  }

  // Convierte una carta a una representación inmutable y serializable.

  private toCardState(card: Card): CardState {
    return { suit: card.suit, value: card.value };
  }

  // Devuelve el estado actual del ciclo de vida de la partida.

  public getStatus(): MatchStatus {
    return this.status;
  }

  // Devuelve el ganador definitivo o null mientras la partida siga abierta.

  public getWinner(): Team | null {
    return this.winner;
  }

  // Devuelve una copia del historial completo de rondas.

  public getRounds(): Round[] {
    return [...this.rounds];
  }

  // Devuelve y limpia los eventos acumulados desde la última lectura.

  public drainEvents(): DomainEvent[] {
    return this.events.splice(0, this.events.length);
  }

  // Consulta el ganador según el tanteador general.

  private getWinningTeam(): Team | null {
    if (this.teamA.getScore() >= this.config.targetScore) return this.teamA;

    if (this.teamB.getScore() >= this.config.targetScore) return this.teamB;

    return null;
  }
}
