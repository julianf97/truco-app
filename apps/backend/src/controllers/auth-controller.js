import * as authService from '../services/auth-service.js';

export async function register(request, response, next) {
  try {
    const result = await authService.register(request.validatedBody);
    return response.status(201).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function login(request, response, next) {
  try {
    const result = await authService.login(request.validatedBody);
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function loginWithGoogle(request, response, next) {
  try {
    const result = await authService.loginWithGoogle(
      request.validatedBody.credential,
    );
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function registerWithGoogle(request, response, next) {
  try {
    const result = await authService.registerWithGoogle(
      request.validatedBody.credential,
    );
    return response.status(201).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function verifyEmail(request, response, next) {
  try {
    const result = await authService.verifyEmail(request.validatedBody);
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function resendEmailVerificationCode(request, response, next) {
  try {
    await authService.resendEmailVerificationCode(request.validatedBody.email);
    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
}

export async function setPassword(request, response, next) {
  try {
    const user = await authService.setPassword(
      request.auth.userId,
      request.validatedBody.password,
    );
    return response.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}

export async function refresh(request, response, next) {
  try {
    const result = await authService.refresh(
      request.validatedBody.refreshToken,
    );
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function logout(request, response, next) {
  try {
    await authService.logout(request.validatedBody.refreshToken);
    return response.status(204).send();
  } catch (error) {
    return next(error);
  }
}

export async function getCurrentUser(request, response, next) {
  try {
    const user = await authService.getAuthenticatedUser(request.auth.userId);
    return response.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}
