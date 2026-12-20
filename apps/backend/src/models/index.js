import registerAssociations from './associations.js';
import User from './user.js';
import Room from './room.js';
import RoomPlayer from './room-player.js';
import Match from './match.js';
import MatchTeam from './match-team.js';
import MatchPlayer from './match-player.js';
import MatchRound from './match-round.js';
import MatchAction from './match-action.js';
import MatchEvent from './match-event.js';
import MatchSnapshot from './match-snapshot.js';
import RefreshToken from './refresh-token.js';
import EmailVerificationCode from './email-verification-code.js';

registerAssociations({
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
});

export {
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
};
