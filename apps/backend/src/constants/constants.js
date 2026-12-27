export const USER_ROLES = {
  REGULAR: 'regular',
  ADMIN: 'admin',
};

export const ROOM_VISIBILITIES = {
  PUBLIC: 'public',
  PRIVATE: 'private',
};

export const ROOM_STATUSES = {
  WAITING: 'waiting',
  PLAYING: 'playing',
  CLOSED: 'closed',
};

export const PLAYER_COUNTS = {
  TWO: 2,
  FOUR: 4,
  SIX: 6,
};

export const TARGET_SCORES = {
  FIFTEEN: 15,
  THIRTY: 30,
};

export const TURN_DURATIONS = {
  FIFTEEN_SECONDS: 15,
  TWENTY_SECONDS: 20,
  THIRTY_SECONDS: 30,
};

export const MATCH_STATUSES = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  FINISHED: 'finished',
  CANCELLED: 'cancelled',
};

export const ROUND_STATUSES = {
  WAITING: 'waiting',
  PLAYING: 'playing',
  FINISHED: 'finished',
};

export const ROUND_MODES = {
  REDONDA: 'redonda',
  PUNTA_Y_HACHA: 'punta_y_hacha',
};

export const MATCH_ACTION_TYPES = {
  PLAY_CARD: 'PLAY_CARD',
  CALL_ENVIDO: 'CALL_ENVIDO',
  CALL_TRUCO: 'CALL_TRUCO',
  CALL_FLOR: 'CALL_FLOR',
  RESPOND_ENVIDO: 'RESPOND_ENVIDO',
  RESPOND_TRUCO: 'RESPOND_TRUCO',
  RESPOND_FLOR: 'RESPOND_FLOR',
  FOLD: 'FOLD',
  ABANDON_MATCH: 'ABANDON_MATCH',
};

export const TEAM_NUMBERS = {
  ONE: 1,
  TWO: 2,
};

export const SEAT_POSITIONS = {
  MIN: 1,
  MAX: PLAYER_COUNTS.SIX,
};
