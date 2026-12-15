import { describe, expect, jest, test } from '@jest/globals';
import { UniqueConstraintError, ValidationError } from 'sequelize';
import AppError from '../../src/errors/app-error.js';
import errorHandler from '../../src/middlewares/error-handler.js';

function createResponse() {
  const response = {
    json: jest.fn(),
    status: jest.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
}

describe('error handler', () => {
  test('serializes application errors with their status, code, and details', () => {
    const response = createResponse();
    const next = jest.fn();

    errorHandler(
      new AppError('Invalid payload.', 422, 'INVALID_PAYLOAD', [
        { field: 'email' },
      ]),
      {},
      response,
      next,
    );

    expect(response.status).toHaveBeenCalledWith(422);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'INVALID_PAYLOAD',
        message: 'Invalid payload.',
        details: [{ field: 'email' }],
      },
    });
  });

  test('maps database uniqueness and validation errors to safe client errors', () => {
    const uniqueResponse = createResponse();
    const validationResponse = createResponse();

    errorHandler(
      new UniqueConstraintError({ errors: [] }),
      {},
      uniqueResponse,
      jest.fn(),
    );
    errorHandler(
      new ValidationError('Invalid model.', []),
      {},
      validationResponse,
      jest.fn(),
    );

    expect(uniqueResponse.status).toHaveBeenCalledWith(409);
    expect(uniqueResponse.json).toHaveBeenCalledWith({
      error: {
        code: 'RESOURCE_CONFLICT',
        message: 'A resource with those values already exists.',
      },
    });
    expect(validationResponse.status).toHaveBeenCalledWith(400);
    expect(validationResponse.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted data is invalid.',
      },
    });
  });

  test('maps malformed JSON to a validation response', () => {
    const response = createResponse();
    const error = new SyntaxError('Unexpected token');
    error.body = '{';

    errorHandler(error, {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'MALFORMED_JSON',
        message: 'The request body contains invalid JSON.',
      },
    });
  });

  test('hides unexpected internal errors', () => {
    const response = createResponse();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    errorHandler(
      new Error('database password should not leak'),
      {},
      response,
      jest.fn(),
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockRestore();
  });
});
