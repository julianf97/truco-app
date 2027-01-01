export default function registerAssociations({
  Auth0Identity,
  User,
  Room,
  RoomPlayer,
  Match,
  MatchTeam,
  MatchPlayer,
  MatchRound,
  MatchAction,
  MatchEvent,
  MatchSnapshot,
  RefreshToken,
  EmailVerificationCode,
}) {
  User.hasMany(Auth0Identity, {
    foreignKey: 'userId',
    as: 'auth0Identities',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Auth0Identity.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  User.hasMany(Room, {
    foreignKey: 'ownerId',
    as: 'ownedRooms',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Room.belongsTo(User, {
    foreignKey: 'ownerId',
    as: 'owner',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Room.hasMany(RoomPlayer, {
    foreignKey: 'roomId',
    as: 'players',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  RoomPlayer.belongsTo(Room, {
    foreignKey: 'roomId',
    as: 'room',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  User.hasMany(RoomPlayer, {
    foreignKey: 'userId',
    as: 'roomParticipations',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  RoomPlayer.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Room.hasMany(Match, {
    foreignKey: 'roomId',
    as: 'matches',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });

  Match.belongsTo(Room, {
    foreignKey: 'roomId',
    as: 'room',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchTeam, {
    foreignKey: 'matchId',
    as: 'teams',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchTeam.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchPlayer, {
    foreignKey: 'matchId',
    as: 'players',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchTeam.hasMany(MatchPlayer, {
    foreignKey: 'matchTeamId',
    as: 'players',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.belongsTo(MatchTeam, {
    foreignKey: 'matchTeamId',
    as: 'team',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  User.hasMany(MatchPlayer, {
    foreignKey: 'userId',
    as: 'matchParticipations',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchRound, {
    foreignKey: 'matchId',
    as: 'rounds',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchRound.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchAction, {
    foreignKey: 'matchId',
    as: 'actions',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchAction.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchRound.hasMany(MatchAction, {
    foreignKey: 'matchRoundId',
    as: 'actions',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchAction.belongsTo(MatchRound, {
    foreignKey: 'matchRoundId',
    as: 'round',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.hasMany(MatchAction, {
    foreignKey: 'matchPlayerId',
    as: 'actions',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchAction.belongsTo(MatchPlayer, {
    foreignKey: 'matchPlayerId',
    as: 'player',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchEvent, {
    foreignKey: 'matchId',
    as: 'events',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchEvent.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchAction.hasMany(MatchEvent, {
    foreignKey: 'matchActionId',
    as: 'events',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchEvent.belongsTo(MatchAction, {
    foreignKey: 'matchActionId',
    as: 'action',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  Match.hasMany(MatchSnapshot, {
    foreignKey: 'matchId',
    as: 'snapshots',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchSnapshot.belongsTo(Match, {
    foreignKey: 'matchId',
    as: 'match',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  User.hasMany(RefreshToken, {
    foreignKey: 'userId',
    as: 'refreshTokens',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  RefreshToken.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  User.hasOne(EmailVerificationCode, {
    foreignKey: 'userId',
    as: 'emailVerificationCode',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  EmailVerificationCode.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  Match.belongsTo(MatchTeam, {
    foreignKey: 'winningTeamId',
    as: 'winningTeam',
    constraints: false,
  });

  MatchTeam.hasMany(Match, {
    foreignKey: 'winningTeamId',
    as: 'wonMatches',
    constraints: false,
  });

  MatchRound.belongsTo(MatchTeam, {
    foreignKey: 'winningTeamId',
    as: 'winningTeam',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchTeam.hasMany(MatchRound, {
    foreignKey: 'winningTeamId',
    as: 'wonRounds',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchRound.belongsTo(MatchPlayer, {
    foreignKey: 'manoPlayerId',
    as: 'manoPlayer',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.hasMany(MatchRound, {
    foreignKey: 'manoPlayerId',
    as: 'manoRounds',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchRound.belongsTo(MatchPlayer, {
    foreignKey: 'dealerPlayerId',
    as: 'dealerPlayer',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  MatchPlayer.hasMany(MatchRound, {
    foreignKey: 'dealerPlayerId',
    as: 'dealtRounds',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
}
