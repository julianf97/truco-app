import * as matchService from '../services/match-service.js';

export async function listRooms(request, response, next) {
  try {
    const rooms = await matchService.listRooms();

    return response.status(200).json({ rooms });
  } catch (error) {
    return next(error);
  }
}
export async function createRoom(request, response, next) {
  try {
    const room = await matchService.createRoom(
      request.auth.userId,
      request.validatedBody,
    );
    return response.status(201).json({ room });
  } catch (error) {
    return next(error);
  }
}
export async function joinRoom(request, response, next) {
  try {
    const result = await matchService.joinRoom(
      Number(request.params.roomId),
      request.auth.userId,
    );
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}
export async function startRoom(request, response, next) {
  try {
    const result = await matchService.startRoom(
      Number(request.params.roomId),
      request.auth.userId,
    );
    return response.status(201).json(result);
  } catch (error) {
    return next(error);
  }
}
export async function getRoom(request, response, next) {
  try {
    const room = await matchService.getRoom(Number(request.params.roomId));
    return response.status(200).json({ room });
  } catch (error) {
    return next(error);
  }
}
export async function deleteRoom(request, response, next) {
  try {
    await matchService.deleteRoomForDevelopment(Number(request.params.roomId));
    return response.sendStatus(204);
  } catch (error) {
    return next(error);
  }
}
export async function getMatchState(request, response, next) {
  try {
    const state = await matchService.getMatchState(
      Number(request.params.matchId),
      request.auth.userId,
    );
    return response.status(200).json({ state });
  } catch (error) {
    return next(error);
  }
}
export async function listMatchEvents(request, response, next) {
  try {
    const result = await matchService.listMatchEvents(
      Number(request.params.matchId),
      request.auth.userId,
      Number(request.query.afterSequence ?? 0),
    );
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}
export async function executeAction(request, response, next) {
  try {
    const state = await matchService.executeAction(
      Number(request.params.matchId),
      request.auth.userId,
      request.validatedBody,
    );
    return response.status(200).json({ state });
  } catch (error) {
    return next(error);
  }
}
