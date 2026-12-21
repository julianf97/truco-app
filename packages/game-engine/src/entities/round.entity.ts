import { Card } from './card.entity.js';
import { Deck } from './deck.entity.js';
import { Player } from './player.entity.js';
import { Team } from './team.entity.js';
import { Trick } from './trick.entity.js';
import { EnvidoBet } from './envido-bet.entity.js';
import { TrucoBet } from './truco-bet.entity.js';
import { FlorBet } from './flor-bet.entity.js';

import { RoundStatus } from '../enums/round-status.enum.js';
import { RoundMode } from '../enums/round-mode.enum.js';
import { EnvidoCall } from '../enums/envido-call.enum.js';
import { EnvidoStatus } from '../enums/envido-status.enum.js';
import { TrucoCall } from '../enums/truco-call-enum.js';
import { TrucoStatus } from '../enums/truco-status.enum.js';
import { FlorCall } from '../enums/flor-call.enum.js';
import { FlorStatus } from '../enums/flor-status.enum.js';
import { CallResponse } from '../enums/call-response.enum.js';

import { RoundRules } from '../rules/round.rules.js';
import { EnvidoRules } from '../rules/envido.rules.js';
import { ScoringRules } from '../rules/scoring.rules.js';
import { FlorRules } from '../rules/flor.rules.js';

import { CARDS_PER_PLAYER } from '../constants/deck.constants.js';
import type { RoundOptions } from '../types/round-options.type.js';

export class Round {
  private deck: Deck;
  private readonly playerOrder: readonly Player[] | null;
  private readonly shuffleDeck: boolean;
  private foldedPlayerIds: Set<string> = new Set();
  private players: Player[] = [];
  private tricks: Trick[] = [];

  private currentTurnIndex: number = 0;
  private trickStartIndex: number = 0;

  private status: RoundStatus = RoundStatus.WAITING;
  private winner: Team | null = null;

  private envidoBet: EnvidoBet;
  private trucoBet: TrucoBet;
  private florBet: FlorBet;

  // Inicializa la ronda con los equipos, la modalidad,
  // el puntaje objetivo y la configuración de Flor.
  constructor(
    public readonly teamA: Team,
    public readonly teamB: Team,
    public readonly mode: RoundMode = RoundMode.REDONDA,
    public readonly targetScore: number = 30,
    public readonly florEnabled: boolean = false,
    options: RoundOptions = {},
  ) {
    ScoringRules.validateTargetScore(targetScore);

    this.deck = options.deck ?? new Deck();
    this.playerOrder = options.playerOrder ?? null;
    this.shuffleDeck = options.shuffleDeck ?? true;

    this.initializePlayers();

    this.envidoBet = new EnvidoBet(teamA.id, teamB.id);

    this.trucoBet = new TrucoBet(teamA.id, teamB.id);

    this.florBet = new FlorBet(teamA.id, teamB.id);
  }

  // ==========================================
  // INICIALIZACIÓN DE LA RONDA
  // ==========================================

  // Valida los equipos y ordena sus jugadores
  // de manera alternada.
  private initializePlayers(): void {
    const playersA = this.teamA.getPlayers();
    const playersB = this.teamB.getPlayers();

    if (this.playerOrder) {
      const allowedPlayers = [...playersA, ...playersB];
      const validOrder =
        this.playerOrder.length > 0 &&
        this.playerOrder.every((player) =>
          allowedPlayers.some((candidate) => candidate.id === player.id),
        );

      if (
        !validOrder ||
        new Set(this.playerOrder.map((player) => player.id)).size !==
          this.playerOrder.length
      ) {
        throw new Error('Invalid player order');
      }

      this.players = [...this.playerOrder];
      return;
    }

    if (
      playersA.length === 0 ||
      playersA.length !== playersB.length ||
      this.teamA.id === this.teamB.id
    ) {
      throw new Error('Invalid team configuration');
    }

    for (let i = 0; i < playersA.length; i++) {
      this.players.push(playersA[i]!, playersB[i]!);
    }

    const playerIds = this.players.map((player) => player.id);

    if (new Set(playerIds).size !== playerIds.length) {
      throw new Error('Duplicate players');
    }
  }

  // Inicia la ronda, mezcla el mazo,
  // reparte las cartas y crea la primera baza.
  public start(): void {
    if (this.status !== RoundStatus.WAITING) {
      throw new Error('The round has already started');
    }

    if (
      ScoringRules.isMatchFinished(this.teamA, this.teamB, this.targetScore)
    ) {
      throw new Error('The match is already finished');
    }

    if (this.shuffleDeck) {
      this.deck.shuffle();
    }

    this.dealCards();

    this.createTrick();

    this.status = RoundStatus.PLAYING;
  }

  // Limpia las manos anteriores y reparte
  // tres cartas a cada jugador.
  private dealCards(): void {
    for (const player of this.players) {
      player.clearHand();
    }

    for (let i = 0; i < CARDS_PER_PLAYER; i++) {
      for (const player of this.players) {
        player.receiveCard(this.deck.draw());
      }
    }
  }

  // Crea una nueva baza y registra quién la comienza.
  private createTrick(): void {
    this.trickStartIndex = this.currentTurnIndex;

    const trick = new Trick(this.getActivePlayers(), this.teamA, this.teamB);

    this.tricks.push(trick);
  }

  // ==========================================
  // JUGADORES, EQUIPOS Y TURNOS
  // ==========================================

  // Devuelve la baza que se está disputando actualmente.
  public getCurrentTrick(): Trick {
    const trick = this.tricks[this.tricks.length - 1];

    if (!trick) {
      throw new Error('There is no active trick');
    }

    return trick;
  }

  // Devuelve el jugador que tiene el turno actual.
  public getCurrentPlayer(): Player {
    return this.players[this.currentTurnIndex]!;
  }

  // Busca un jugador mediante su identificador.
  private getPlayerById(playerId: string): Player {
    const player = this.players.find((player) => player.id === playerId);

    if (!player) {
      throw new Error('Invalid player');
    }

    return player;
  }

  // Busca un jugador que todavía puede intervenir en la mano.
  private getActivePlayerById(playerId: string): Player {
    const player = this.getPlayerById(playerId);

    if (this.foldedPlayerIds.has(player.id)) {
      throw new Error('The player has folded');
    }

    return player;
  }

  // Devuelve el equipo al que pertenece un jugador.
  private getPlayerTeam(playerId: string): Team {
    if (this.teamA.hasPlayer(playerId)) {
      return this.teamA;
    }

    if (this.teamB.hasPlayer(playerId)) {
      return this.teamB;
    }

    throw new Error('The player does not belong to any team');
  }

  // Busca un equipo mediante su identificador.
  private getTeamById(teamId: string): Team {
    if (this.teamA.id === teamId) {
      return this.teamA;
    }

    if (this.teamB.id === teamId) {
      return this.teamB;
    }

    throw new Error('Invalid team');
  }

  // Devuelve el equipo contrario al recibido.
  private getOpponentTeam(team: Team): Team {
    if (team.id === this.teamA.id) {
      return this.teamB;
    }

    if (team.id === this.teamB.id) {
      return this.teamA;
    }

    throw new Error('Invalid team');
  }

  // Valida que la ronda se encuentre en curso.
  private validateRoundInProgress(): void {
    if (this.status !== RoundStatus.PLAYING) {
      throw new Error('The round is not in progress');
    }
  }

  // Devuelve los jugadores que aún pueden intervenir en las bazas restantes.
  private getActivePlayers(): Player[] {
    return this.players.filter(
      (player) => !this.foldedPlayerIds.has(player.id),
    );
  }

  // Avanza circularmente, omitiendo a quienes se fueron al mazo.
  private nextTurn(): void {
    for (let offset = 1; offset <= this.players.length; offset += 1) {
      const index = (this.currentTurnIndex + offset) % this.players.length;

      if (!this.foldedPlayerIds.has(this.players[index]!.id)) {
        this.currentTurnIndex = index;
        return;
      }
    }

    throw new Error('There are no active players');
  }

  // ==========================================
  // SISTEMA DE FLOR
  // ==========================================

  // Indica si la modalidad con Flor está habilitada.
  public isFlorEnabled(): boolean {
    return this.florEnabled;
  }

  // Devuelve los jugadores participantes que tienen Flor.
  private getPlayersWithFlor(): Player[] {
    if (!this.florEnabled) {
      return [];
    }

    return FlorRules.getPlayersWithFlor(this.getActivePlayers());
  }

  // Indica si al menos uno de los jugadores recibió Flor en esta mano.
  // Mientras exista Flor, el Envido no es una acción legal.
  public hasFlor(): boolean {
    return this.getPlayersWithFlor().length > 0;
  }

  // Indica si todavía existen jugadores
  // que deben declarar su Flor.
  public hasUndeclaredFlor(): boolean {
    const declaredPlayers = this.florBet.getDeclaredPlayerIds();

    return this.getPlayersWithFlor().some(
      (player) => !declaredPlayers.includes(player.id),
    );
  }

  // Valida que un jugador esté habilitado
  // para declarar Flor.
  private validateFlorDeclaration(player: Player): void {
    this.validateRoundInProgress();

    if (!this.florEnabled) {
      throw new Error('Flor is disabled');
    }

    if (this.tricks.length !== 1) {
      throw new Error('Flor can only be declared in the first trick');
    }

    if (player.getRemainingCards() !== CARDS_PER_PLAYER) {
      throw new Error('The player has already played a card');
    }

    if (!FlorRules.hasFlor(player.getOriginalHand())) {
      throw new Error('The player does not have flor');
    }

    if (this.florBet.isFinished()) {
      throw new Error('The flor is already finished');
    }
  }

  // Registra la declaración de Flor de un jugador
  // y verifica si puede resolverse automáticamente.
  public declareFlor(playerId: string): void {
    const player = this.getActivePlayerById(playerId);

    this.validateFlorDeclaration(player);

    const team = this.getPlayerTeam(playerId);

    this.florBet.declareFlor(player.id, team.id);

    this.tryResolveSimpleFlor();
  }

  // Resuelve automáticamente la Flor cuando todos
  // los jugadores correspondientes la declararon
  // y solamente uno de los equipos tiene Flor.
  private tryResolveSimpleFlor(): void {
    if (this.hasUndeclaredFlor()) {
      return;
    }

    if (!this.florBet.isPending()) {
      return;
    }

    if (this.florBet.bothTeamsHaveFlor()) {
      return;
    }

    const winningTeam = FlorRules.getWinningTeam(
      this.getActivePlayers(),
      this.teamA,
      this.teamB,
    );

    this.florBet.resolveSimpleFlor(winningTeam.id);

    this.resolveFlor();
  }

  // Registra un canto de Contraflor
  // o Contraflor al Resto.
  public callFlor(playerId: string, call: FlorCall): void {
    this.validateRoundInProgress();

    if (call === FlorCall.RESOLVE_FLOR) {
      this.resolveSimpleFlor(playerId);

      return;
    }

    if (call === FlorCall.FLOR) {
      this.declareFlor(playerId);

      return;
    }

    if (!this.florEnabled) {
      throw new Error('Flor is disabled');
    }

    const player = this.getActivePlayerById(playerId);

    if (!FlorRules.hasFlor(player.getOriginalHand())) {
      throw new Error('The player does not have flor');
    }

    if (!this.florBet.getDeclaredPlayerIds().includes(playerId)) {
      throw new Error('The player must declare flor first');
    }

    if (this.hasUndeclaredFlor()) {
      throw new Error('All players must declare their flor first');
    }

    const team = this.getPlayerTeam(playerId);

    this.florBet.raise(team.id, call);
  }

  // Resuelve las flores declaradas por ambos equipos
  // cuando ninguno realiza un aumento de apuesta.
  public resolveSimpleFlor(playerId: string): void {
    this.validateRoundInProgress();

    if (!this.florEnabled) {
      throw new Error('Flor is disabled');
    }

    if (this.hasUndeclaredFlor()) {
      throw new Error('There are undeclared flores');
    }

    if (!this.florBet.isPending()) {
      throw new Error('There is no pending flor');
    }

    if (this.florBet.getLastCall() !== FlorCall.FLOR) {
      throw new Error('There is an active flor raise');
    }

    const player = this.getActivePlayerById(playerId);

    if (!FlorRules.hasFlor(player.getOriginalHand())) {
      throw new Error('The player does not have flor');
    }

    const team = this.getPlayerTeam(playerId);

    if (team.id === this.florBet.getLastCallerTeamId()) {
      throw new Error('The opposing team must resolve the flor');
    }

    const winningTeam = FlorRules.getWinningTeam(
      this.getActivePlayers(),
      this.teamA,
      this.teamB,
    );

    this.florBet.resolveSimpleFlor(winningTeam.id);

    this.resolveFlor();
  }

  // Procesa la respuesta a una Contraflor
  // o Contraflor al Resto.
  public respondFlor(playerId: string, response: CallResponse): void {
    this.validateRoundInProgress();

    if (!this.florEnabled) {
      throw new Error('Flor is disabled');
    }

    const player = this.getActivePlayerById(playerId);

    if (!FlorRules.hasFlor(player.getOriginalHand())) {
      throw new Error('The player does not have flor');
    }

    const team = this.getPlayerTeam(playerId);

    this.florBet.respond(team.id, response);

    this.resolveFlor();
  }

  // Determina el equipo ganador de la Flor
  // y otorga los puntos correspondientes.
  private resolveFlor(): void {
    const status = this.florBet.getStatus();

    let winningTeam: Team;
    let points: number;

    if (status === FlorStatus.ACCEPTED) {
      winningTeam = FlorRules.getWinningTeam(
        this.getActivePlayers(),
        this.teamA,
        this.teamB,
      );

      if (this.florBet.hasContraflorAlResto()) {
        const restoPoints = ScoringRules.calculateFaltaEnvido(
          this.teamA,
          this.teamB,
          this.targetScore,
        );

        points = this.florBet.getAcceptedPoints(restoPoints);
      } else {
        points = this.florBet.getAcceptedPoints();
      }
    } else if (status === FlorStatus.REJECTED) {
      const callerTeamId = this.florBet.getLastCallerTeamId();

      if (callerTeamId === null) {
        throw new Error('Invalid flor caller');
      }

      winningTeam = this.getTeamById(callerTeamId);

      points = this.florBet.getRejectedPoints();
    } else {
      throw new Error('The flor is not finished');
    }

    winningTeam.addPoints(points);

    this.florBet.markAsResolved();

    this.checkMatchFinished();
  }

  // Indica si existe alguna Flor pendiente
  // de declaración o resolución.
  public hasPendingFlor(): boolean {
    return (
      this.florEnabled && (this.hasUndeclaredFlor() || this.florBet.isPending())
    );
  }

  // Indica si el jugador puede declarar Flor sin que el motor rechace la acción.
  public canDeclareFlor(playerId: string): boolean {
    try {
      const player = this.getActivePlayerById(playerId);

      this.validateFlorDeclaration(player);

      return !this.florBet.getDeclaredPlayerIds().includes(playerId);
    } catch {
      return false;
    }
  }

  // Indica si el jugador puede responder una apuesta pendiente de Flor.
  public canRespondFlor(playerId: string): boolean {
    try {
      this.validateRoundInProgress();

      if (!this.florEnabled) {
        return false;
      }

      const player = this.getActivePlayerById(playerId);

      if (!FlorRules.hasFlor(player.getOriginalHand())) {
        return false;
      }

      return (
        this.florBet.isPending() &&
        this.florBet.getRespondingTeamId() === this.getPlayerTeam(playerId).id
      );
    } catch {
      return false;
    }
  }

  // Devuelve las subas de Flor que el jugador puede realizar ahora.
  public getAvailableFlorRaises(playerId: string): FlorCall[] {
    try {
      this.validateRoundInProgress();

      if (!this.florEnabled || this.hasUndeclaredFlor()) {
        return [];
      }

      const player = this.getActivePlayerById(playerId);

      if (
        !FlorRules.hasFlor(player.getOriginalHand()) ||
        !this.florBet.getDeclaredPlayerIds().includes(playerId)
      ) {
        return [];
      }

      return this.florBet.getAvailableRaises(this.getPlayerTeam(playerId).id);
    } catch {
      return [];
    }
  }

  // Indica si el jugador rival puede resolver una Flor simple sin aumentos.
  public canResolveSimpleFlor(playerId: string): boolean {
    try {
      this.validateRoundInProgress();

      if (
        !this.florEnabled ||
        this.hasUndeclaredFlor() ||
        !this.florBet.isPending() ||
        this.florBet.getLastCall() !== FlorCall.FLOR
      ) {
        return false;
      }

      const player = this.getActivePlayerById(playerId);

      return (
        FlorRules.hasFlor(player.getOriginalHand()) &&
        this.getPlayerTeam(playerId).id !== this.florBet.getLastCallerTeamId()
      );
    } catch {
      return false;
    }
  }

  // Devuelve el estado actual de la apuesta de Flor.
  public getFlorStatus(): FlorStatus {
    return this.florBet.getStatus();
  }

  // Devuelve una copia del historial de cantos de Flor.
  public getFlorCalls(): FlorCall[] {
    return this.florBet.getCalls();
  }

  // Devuelve el equipo que debe responder a la Flor.
  public getFlorRespondingTeamId(): string | null {
    return this.florBet.getRespondingTeamId();
  }

  // Indica si un jugador ya declaró Flor en esta mano.
  public hasDeclaredFlor(playerId: string): boolean {
    return this.florBet.getDeclaredPlayerIds().includes(playerId);
  }

  // Devuelve el equipo que realizó el último canto de Flor.
  public getFlorLastCallerTeamId(): string | null {
    return this.florBet.getLastCallerTeamId();
  }

  // Devuelve los identificadores de los jugadores
  // que ya declararon Flor.
  public getDeclaredFlorPlayerIds(): string[] {
    return this.florBet.getDeclaredPlayerIds();
  }

  // ==========================================
  // SISTEMA DE ENVIDO
  // ==========================================

  // Valida si un jugador puede iniciar el Envido.
  // Permite interrumpir el primer canto de Truco.
  private validateInitialEnvidoCall(player: Player): void {
    if (this.tricks.length !== 1) {
      throw new Error('Envido can only be called in the first trick');
    }

    if (player.getRemainingCards() !== CARDS_PER_PLAYER) {
      throw new Error('The player has already played a card');
    }

    const trucoStatus = this.trucoBet.getStatus();

    if (trucoStatus === TrucoStatus.ACCEPTED) {
      throw new Error('Envido cannot be called after accepting truco');
    }

    if (this.trucoBet.isPending()) {
      const team = this.getPlayerTeam(player.id);

      if (
        this.trucoBet.getLastCall() !== TrucoCall.TRUCO ||
        this.trucoBet.getRespondingTeamId() !== team.id
      ) {
        throw new Error('Invalid envido interruption');
      }

      return;
    }
  }

  // Registra un canto de Envido, Real Envido o Falta Envido.
  // Impide cantar Envido cuando corresponde jugar Flor.
  public callEnvido(playerId: string, call: EnvidoCall): void {
    this.validateRoundInProgress();

    if (this.florEnabled && this.getPlayersWithFlor().length > 0) {
      throw new Error('Envido is unavailable when flor is present');
    }

    const player = this.getActivePlayerById(playerId);

    const team = this.getPlayerTeam(playerId);

    if (this.envidoBet.isFinished()) {
      throw new Error('The envido is already finished');
    }

    if (this.envidoBet.getStatus() === EnvidoStatus.NOT_STARTED) {
      this.validateInitialEnvidoCall(player);
    }

    this.envidoBet.call(team.id, call);
  }

  // Procesa la respuesta al Envido
  // y resuelve los puntos correspondientes.
  public respondEnvido(playerId: string, response: CallResponse): void {
    this.validateRoundInProgress();

    if (this.hasPendingFlor()) {
      throw new Error('Flor must be resolved first');
    }

    this.getActivePlayerById(playerId);

    const team = this.getPlayerTeam(playerId);

    this.envidoBet.respond(team.id, response);

    this.resolveEnvido();
  }

  // Determina el equipo ganador del Envido
  // y le otorga los puntos correspondientes.
  private resolveEnvido(): void {
    const status = this.envidoBet.getStatus();

    let winningTeam: Team;
    let points: number;

    if (status === EnvidoStatus.ACCEPTED) {
      winningTeam = EnvidoRules.getWinningTeam(
        this.players,
        this.teamA,
        this.teamB,
      );

      if (this.envidoBet.hasFaltaEnvido()) {
        const faltaEnvidoPoints = ScoringRules.calculateFaltaEnvido(
          this.teamA,
          this.teamB,
          this.targetScore,
        );

        points = this.envidoBet.getAcceptedPoints(faltaEnvidoPoints);
      } else {
        points = this.envidoBet.getAcceptedPoints();
      }
    } else if (status === EnvidoStatus.REJECTED) {
      const callerTeamId = this.envidoBet.getLastCallerTeamId();

      if (callerTeamId === null) {
        throw new Error('Invalid envido caller');
      }

      winningTeam = this.getTeamById(callerTeamId);

      points = this.envidoBet.getRejectedPoints();
    } else {
      throw new Error('The envido is not finished');
    }

    winningTeam.addPoints(points);

    this.checkMatchFinished();
  }

  // Indica si existe un Envido pendiente de respuesta.
  public hasPendingEnvido(): boolean {
    return this.envidoBet.getStatus() === EnvidoStatus.PENDING;
  }

  // Devuelve los cantos de Envido que el jugador puede realizar ahora.
  public getAvailableEnvidoCalls(playerId: string): EnvidoCall[] {
    try {
      this.validateRoundInProgress();

      if (this.florEnabled && this.getPlayersWithFlor().length > 0) {
        return [];
      }

      const player = this.getActivePlayerById(playerId);

      if (this.envidoBet.isFinished()) {
        return [];
      }

      if (this.envidoBet.getStatus() === EnvidoStatus.NOT_STARTED) {
        this.validateInitialEnvidoCall(player);
      }

      return this.envidoBet.getAvailableCalls(this.getPlayerTeam(playerId).id);
    } catch {
      return [];
    }
  }

  // Devuelve el estado actual de la apuesta de Envido.
  public getEnvidoStatus(): EnvidoStatus {
    return this.envidoBet.getStatus();
  }

  // Devuelve una copia del historial de cantos de Envido.
  public getEnvidoCalls(): EnvidoCall[] {
    return this.envidoBet.getCalls();
  }

  // Devuelve el equipo que debe responder al Envido.
  public getEnvidoRespondingTeamId(): string | null {
    return this.envidoBet.getRespondingTeamId();
  }

  // ==========================================
  // SISTEMA DE TRUCO
  // ==========================================

  // Registra un canto de Truco, Retruco o Vale Cuatro.
  // Respeta la prioridad de la Flor y del Envido.
  public callTruco(playerId: string, call: TrucoCall): void {
    this.validateRoundInProgress();

    if (this.hasPendingFlor()) {
      throw new Error('Flor must be resolved first');
    }

    if (this.hasPendingEnvido()) {
      throw new Error('Envido must be resolved first');
    }

    this.getActivePlayerById(playerId);

    const team = this.getPlayerTeam(playerId);

    this.trucoBet.call(team.id, call);
  }

  // Procesa la respuesta Quiero o No quiero al Truco.
  // Si el canto es rechazado, finaliza la mano.
  public respondTruco(playerId: string, response: CallResponse): void {
    this.validateRoundInProgress();

    if (this.hasPendingFlor()) {
      throw new Error('Flor must be resolved first');
    }

    if (this.hasPendingEnvido()) {
      throw new Error('Envido must be resolved first');
    }

    this.getActivePlayerById(playerId);

    const team = this.getPlayerTeam(playerId);

    this.trucoBet.respond(team.id, response);

    if (this.trucoBet.isRejected()) {
      this.resolveRejectedTruco();
    }
  }

  // Otorga los puntos correspondientes al equipo
  // que realizó el último canto rechazado.
  private resolveRejectedTruco(): void {
    const callerTeamId = this.trucoBet.getLastCallerTeamId();

    if (callerTeamId === null) {
      throw new Error('Invalid truco caller');
    }

    const winningTeam = this.getTeamById(callerTeamId);

    const points = this.trucoBet.getRejectedPoints();

    this.finishRound(winningTeam, points);
  }

  // Indica si existe un Truco pendiente de respuesta.
  public hasPendingTruco(): boolean {
    return this.trucoBet.isPending();
  }

  // Devuelve el siguiente canto de Truco que el jugador puede realizar ahora.
  public getAvailableTrucoCalls(playerId: string): TrucoCall[] {
    try {
      this.validateRoundInProgress();

      if (this.hasPendingFlor() || this.hasPendingEnvido()) {
        return [];
      }

      this.getActivePlayerById(playerId);

      return this.trucoBet.getAvailableCalls(this.getPlayerTeam(playerId).id);
    } catch {
      return [];
    }
  }

  // Devuelve el estado actual de la apuesta de Truco.
  public getTrucoStatus(): TrucoStatus {
    return this.trucoBet.getStatus();
  }

  // Devuelve una copia del historial de cantos de Truco.
  public getTrucoCalls(): TrucoCall[] {
    return this.trucoBet.getCalls();
  }

  // Devuelve los puntos aceptados en el Truco.
  public getTrucoPoints(): number {
    return this.trucoBet.getAcceptedPoints();
  }

  // Devuelve el equipo que debe responder al Truco.
  public getTrucoRespondingTeamId(): string | null {
    return this.trucoBet.getRespondingTeamId();
  }

  // Devuelve el equipo que tiene derecho
  // a aumentar la apuesta de Truco.
  public getTrucoRaisingTeamId(): string | null {
    return this.trucoBet.getRaisingTeamId();
  }

  // Devuelve el siguiente canto permitido del Truco.
  public getNextTrucoCall(): TrucoCall | null {
    return this.trucoBet.getNextCall();
  }

  // ==========================================
  // CONTROL DE JUGADAS
  // ==========================================

  // Indica si existe alguna apuesta pendiente.
  public hasPendingBet(): boolean {
    return (
      this.hasPendingFlor() || this.hasPendingEnvido() || this.hasPendingTruco()
    );
  }

  // Valida el turno y las apuestas pendientes
  // antes de permitir que un jugador juegue una carta.
  public playCard(playerId: string, cardIndex: number): Card {
    this.validateRoundInProgress();

    if (this.hasPendingBet()) {
      throw new Error('There is a pending bet');
    }

    const player = this.getCurrentPlayer();

    if (player.id !== playerId) {
      throw new Error('It is not your turn');
    }

    const trick = this.getCurrentTrick();

    if (trick.hasPlayed(playerId)) {
      throw new Error('The player has already played');
    }

    const card = player.playCard(cardIndex);

    trick.addPlay(player, card);

    if (trick.isFinished()) {
      this.resolveTrick();
    } else {
      this.nextTurn();
    }

    return card;
  }

  // Resuelve la baza finalizada y comprueba
  // si existe un equipo ganador de la mano.
  private resolveTrick(): void {
    const trick = this.getCurrentTrick();

    const winningTeam = RoundRules.getWinner(this.tricks, this.getManoTeam());

    if (winningTeam) {
      this.finishRound(winningTeam, this.trucoBet.getAcceptedPoints());

      return;
    }

    this.setNextTrickStarter(trick);

    this.createTrick();
  }

  // Determina quién comienza la siguiente baza.
  // Si hay parda, comienza quien inició la anterior.
  private setNextTrickStarter(trick: Trick): void {
    if (trick.isDraw()) {
      this.currentTurnIndex = this.trickStartIndex;

      return;
    }

    const winningPlayer = trick.getWinningPlayers()[0]!;

    this.currentTurnIndex = this.players.findIndex(
      (player) => player.id === winningPlayer.id,
    );
  }

  // ==========================================
  // IRSE AL MAZO
  // ==========================================

  // Retira a un jugador de la mano; su equipo continúa mientras conserve integrantes activos.
  public fold(playerId: string): void {
    this.validateRoundInProgress();
    const player = this.getPlayerById(playerId);

    if (this.foldedPlayerIds.has(player.id)) {
      throw new Error('The player has already folded');
    }

    this.foldedPlayerIds.add(player.id);

    this.florBet.withdrawPlayer(player.id);

    const trick = this.getCurrentTrick();
    trick.removePlayer(player.id);

    const foldedTeam = this.getPlayerTeam(player.id);
    const hasActiveTeammate = this.getActivePlayers().some((activePlayer) =>
      foldedTeam.hasPlayer(activePlayer.id),
    );

    if (!hasActiveTeammate) {
      this.resolveLastTeamFold(foldedTeam, trick);

      return;
    }

    this.tryResolveSimpleFlor();

    if (this.status !== RoundStatus.PLAYING) {
      return;
    }

    if (trick.isFinished()) {
      this.resolveTrick();
      return;
    }

    if (this.getCurrentPlayer().id === player.id) {
      this.nextTurn();
    }
  }

  // Resuelve una retirada total del equipo. Un canto pendiente se considera
  // rechazado y el rival cobra sus puntos; la mano se termina una sola vez.
  private resolveLastTeamFold(foldedTeam: Team, trick: Trick): void {
    const winningTeam = this.getOpponentTeam(foldedTeam);
    const pendingEnvido = this.hasPendingEnvido();
    const pendingFlor = this.florBet.isPending();
    const pendingTruco = this.hasPendingTruco();

    let points = 0;

    if (pendingEnvido) {
      this.envidoBet.rejectDueToFold();
      points += this.envidoBet.getRejectedPoints();
    }

    if (pendingFlor) {
      this.florBet.rejectDueToFold(foldedTeam.id);
      points += this.florBet.getRejectedPoints();
    }

    if (pendingTruco) {
      this.trucoBet.rejectDueToFold();
      points += this.trucoBet.getRejectedPoints();
    } else {
      points += this.trucoBet.getAcceptedPoints();
    }

    const firstTrickWithoutCards =
      this.tricks.length === 1 && trick.getPlays().length === 0;
    const envidoWasAvailable =
      !pendingEnvido &&
      !pendingFlor &&
      !pendingTruco &&
      this.envidoBet.getStatus() === EnvidoStatus.NOT_STARTED &&
      !this.hasFlor();

    if (firstTrickWithoutCards && envidoWasAvailable) {
      points += 1;
    }

    this.finishRound(winningTeam, points);
  }

  // ==========================================
  // FINALIZACIÓN Y PUNTUACIÓN
  // ==========================================

  // Finaliza la mano, registra el ganador
  // y otorga los puntos correspondientes una sola vez.
  private finishRound(winningTeam: Team, points: number): void {
    this.validateRoundInProgress();

    winningTeam.addPoints(points);

    this.winner = winningTeam;

    this.status = RoundStatus.FINISHED;
  }

  // Comprueba si algún equipo ganó la partida.
  // Finaliza la ronda sin otorgar puntos adicionales.
  private checkMatchFinished(): void {
    const winningTeam = ScoringRules.getWinningTeam(
      this.teamA,
      this.teamB,
      this.targetScore,
    );

    if (winningTeam) {
      this.status = RoundStatus.FINISHED;
    }
  }

  // ==========================================
  // CONSULTAS DEL ESTADO DE LA RONDA
  // ==========================================

  // Devuelve el equipo que comenzó la mano.
  public getManoTeam(): Team {
    return this.getPlayerTeam(this.players[0]!.id);
  }

  // Devuelve el equipo ganador de la mano.
  // Puede devolver null si la partida terminó
  // mediante Envido o Flor.
  public getWinner(): Team | null {
    return this.winner;
  }

  // Devuelve el equipo ganador de la partida.
  // Devuelve null si todavía no terminó.
  public getMatchWinner(): Team | null {
    return ScoringRules.getWinningTeam(
      this.teamA,
      this.teamB,
      this.targetScore,
    );
  }

  // Devuelve el estado actual de la ronda.
  public getStatus(): RoundStatus {
    return this.status;
  }

  // Devuelve una copia del array de bazas.
  public getTricks(): Trick[] {
    return [...this.tricks];
  }

  // Devuelve una copia del array de participantes.
  public getPlayers(): Player[] {
    return [...this.players];
  }

  // Indica si el jugador se retiró de la mano actual.
  public hasPlayerFolded(playerId: string): boolean {
    this.getPlayerById(playerId);

    return this.foldedPlayerIds.has(playerId);
  }

  // Indica si la ronda ya fue iniciada.
  public isStarted(): boolean {
    return this.status !== RoundStatus.WAITING;
  }

  // Indica si la ronda ha finalizado.
  public isFinished(): boolean {
    return this.status === RoundStatus.FINISHED;
  }
}
