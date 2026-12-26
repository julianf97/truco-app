import { Router } from 'express';
import {
  createRoom,
  deleteRoom,
  listRooms,
  listMatchEvents,
  executeAction,
  getMatchState,
  getRoom,
  joinRoom,
  startRoom,
} from '../controllers/match-controller.js';
import authenticate from '../middlewares/authenticate.js';
import handleValidation from '../middlewares/handle-validation.js';
import {
  createRoomValidation,
  executeActionValidation,
  matchEventsValidation,
  matchIdValidation,
  roomIdValidation,
} from '../validators/match-validator.js';

const router = Router();
router.use(authenticate);
router.get('/rooms', listRooms);
router.post('/rooms', createRoomValidation, handleValidation, createRoom);
router.get('/rooms/:roomId', roomIdValidation, handleValidation, getRoom);
router.delete('/rooms/:roomId', roomIdValidation, handleValidation, deleteRoom);
router.post(
  '/rooms/:roomId/join',
  roomIdValidation,
  handleValidation,
  joinRoom,
);
router.post(
  '/rooms/:roomId/start',
  roomIdValidation,
  handleValidation,
  startRoom,
);
router.get(
  '/matches/:matchId',
  matchIdValidation,
  handleValidation,
  getMatchState,
);
router.get(
  '/matches/:matchId/events',
  matchEventsValidation,
  handleValidation,
  listMatchEvents,
);
router.post(
  '/matches/:matchId/actions',
  executeActionValidation,
  handleValidation,
  executeAction,
);
export default router;
