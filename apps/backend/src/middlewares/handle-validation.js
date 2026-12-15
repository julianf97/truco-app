import { matchedData, validationResult } from 'express-validator';

export default function handleValidation(request, response, next) {
  const result = validationResult(request);

  if (!result.isEmpty()) {
    return response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted data is invalid.',
        details: result.array().flatMap((error) => {
          if (error.type === 'unknown_fields') {
            return error.fields.map(({ path }) => ({
              field: path,
              message: 'Unknown field.',
            }));
          }

          return [
            {
              field: error.path ?? 'body',
              message: error.msg,
            },
          ];
        }),
      },
    });
  }

  request.validatedBody = matchedData(request, {
    locations: ['body'],
  });

  return next();
}
