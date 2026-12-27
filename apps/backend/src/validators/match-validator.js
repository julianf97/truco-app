import { body, checkExact, param, query } from 'express-validator';
import {
  PLAYER_COUNTS,
  TARGET_SCORES,
  TURN_DURATIONS,
} from '../constants/constants.js';

const roomId = param('roomId').isInt({ min: 1 }).toInt();
const matchId = param('matchId').isInt({ min: 1 }).toInt();
const afterSequence = query('afterSequence').optional().isInt({ min: 0 }).toInt();
const actionType = [
  'PLAY_CARD',
  'CALL_ENVIDO',
  'CALL_TRUCO',
  'CALL_FLOR',
  'RESPOND_ENVIDO',
  'RESPOND_TRUCO',
  'RESPOND_FLOR',
  'FOLD',
  'ABANDON_MATCH',
];

export const createRoomValidation = [
  body('name').isString().trim().isLength({ min: 3, max: 255 }),
  body('maxPlayers').isInt().isIn(Object.values(PLAYER_COUNTS)).toInt(),
  body('targetScore').isInt().isIn(Object.values(TARGET_SCORES)).toInt(),
  body('turnSeconds')
    .optional()
    .isInt()
    .isIn(Object.values(TURN_DURATIONS))
    .toInt(),
  body('florEnabled').isBoolean().toBoolean(),
  body('puntaYHachaEnabled').isBoolean().toBoolean(),
  body('visibility').optional().equals('public'),
  checkExact([], { locations: ['body'] }),
];
export const roomIdValidation = [roomId];
export const matchIdValidation = [matchId];
export const matchEventsValidation = [matchId, afterSequence];
export const executeActionValidation = [
  matchId,
  body('clientActionId').isUUID(4),
  body('expectedVersion').isInt({ min: 1 }).toInt(),
  body('action').isObject(),
  body('action.type').isIn(actionType),
  body('action.cardIndex')
    .if(body('action.type').equals('PLAY_CARD'))
    .isInt({ min: 0 })
    .toInt(),
  body('action.call').optional().isString().isLength({ min: 1, max: 64 }),
  body('action.response').optional().isIn(['quiero', 'no_quiero']),
  checkExact([], { locations: ['body'] }),
];
