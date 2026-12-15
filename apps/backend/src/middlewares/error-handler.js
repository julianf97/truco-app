import { UniqueConstraintError, ValidationError } from 'sequelize';
import AppError from '../errors/app-error.js';

export default function errorHandler(error, _request, response, next) {
  void next;

  if (error instanceof AppError) {
    return response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
  }

  if (error instanceof UniqueConstraintError) {
    return response.status(409).json({
      error: {
        code: 'RESOURCE_CONFLICT',
        message: 'A resource with those values already exists.',
      },
    });
  }

  if (error instanceof ValidationError) {
    return response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted data is invalid.',
      },
    });
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({
      error: {
        code: 'MALFORMED_JSON',
        message: 'The request body contains invalid JSON.',
      },
    });
  }

  console.error(error);

  return response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}
