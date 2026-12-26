const openapiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Truco API',
    version: '0.1.0',
    description:
      'Interactive documentation for the backend authentication API.',
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Local development server',
    },
  ],
  tags: [
    {
      name: 'Authentication',
      description:
        'User registration, session management, and current user access.',
    },
  ],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/RegisterRequest',
              },
            },
          },
        },
        responses: {
          201: {
            description: 'User registered and authenticated.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuthResponse',
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ValidationError' },
          409: { $ref: '#/components/responses/ConflictError' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Log in',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/LoginRequest',
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Authenticated session.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuthResponse',
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ValidationError' },
          401: { $ref: '#/components/responses/AuthenticationError' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate a refresh token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/RefreshRequest',
              },
            },
          },
        },
        responses: {
          200: {
            description: 'New access and refresh tokens.',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/AuthResponse',
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ValidationError' },
          401: { $ref: '#/components/responses/AuthenticationError' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Revoke a refresh token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/RefreshRequest',
              },
            },
          },
        },
        responses: {
          204: {
            description: 'The refresh token was revoked when it existed.',
          },
          400: { $ref: '#/components/responses/ValidationError' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get the authenticated user',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Current authenticated user.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['user'],
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          401: { $ref: '#/components/responses/AuthenticationError' },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      RegisterRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['username', 'email', 'password'],
        properties: {
          username: {
            type: 'string',
            minLength: 3,
            maxLength: 255,
            pattern: '^[a-zA-Z0-9_]+$',
            example: 'julian_97',
          },
          email: {
            type: 'string',
            format: 'email',
            example: 'julian@example.com',
          },
          password: {
            type: 'string',
            minLength: 12,
            maxLength: 128,
            format: 'password',
            example: 'secure-password-123',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['email', 'password'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
          },
          password: {
            type: 'string',
            minLength: 12,
            maxLength: 128,
            format: 'password',
          },
        },
      },
      RefreshRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['refreshToken'],
        properties: {
          refreshToken: {
            type: 'string',
            minLength: 1,
          },
        },
      },
      User: {
        type: 'object',
        required: [
          'id',
          'username',
          'email',
          'role',
          'enabled',
          'hasGoogleLogin',
          'hasPassword',
          'emailVerified',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: { type: 'integer', example: 1 },
          username: { type: 'string', example: 'julian_97' },
          email: {
            type: 'string',
            format: 'email',
            example: 'julian@example.com',
          },
          role: { type: 'string', example: 'regular' },
          enabled: { type: 'boolean', example: true },
          hasGoogleLogin: { type: 'boolean', example: true },
          hasPassword: { type: 'boolean', example: false },
          emailVerified: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        required: ['user', 'accessToken', 'refreshToken', 'tokenType'],
        properties: {
          user: { $ref: '#/components/schemas/User' },
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
          tokenType: { type: 'string', example: 'Bearer' },
        },
      },
      Error: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
    },
    responses: {
      ValidationError: {
        description: 'Request validation failed.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
          },
        },
      },
      AuthenticationError: {
        description: 'Authentication failed or the token is invalid.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
          },
        },
      },
      ConflictError: {
        description:
          'A user with the submitted username or email already exists.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
          },
        },
      },
    },
  },
};

openapiDocument.paths['/auth/google/login'] = {
  post: {
    tags: ['Authentication'],
    summary: 'Sign in with an existing Google-linked account',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/GoogleCredentialRequest' },
        },
      },
    },
    responses: {
      200: {
        description:
          'Authenticated session for an existing Google-linked account.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AuthResponse' },
          },
        },
      },
      400: { $ref: '#/components/responses/ValidationError' },
      401: { $ref: '#/components/responses/AuthenticationError' },
    },
  },
};

openapiDocument.paths['/auth/google/register'] = {
  post: {
    tags: ['Authentication'],
    summary: 'Register a new account with a Google ID token',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/GoogleRegistrationRequest' },
        },
      },
    },
    responses: {
      201: {
        description: 'New Google account pending email verification.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AuthResponse' },
          },
        },
      },
      400: { $ref: '#/components/responses/ValidationError' },
      409: { $ref: '#/components/responses/ConflictError' },
    },
  },
};

openapiDocument.paths['/auth/password'] = {
  post: {
    tags: ['Authentication'],
    summary: 'Set the first password for a Google-only account',
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/SetPasswordRequest' },
        },
      },
    },
    responses: {
      200: {
        description: 'Password configured for the current user.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['user'],
              properties: {
                user: { $ref: '#/components/schemas/User' },
              },
            },
          },
        },
      },
      400: { $ref: '#/components/responses/ValidationError' },
      401: { $ref: '#/components/responses/AuthenticationError' },
      409: { $ref: '#/components/responses/ConflictError' },
    },
  },
};

openapiDocument.paths['/auth/email-verification/verify'] = {
  post: {
    tags: ['Authentication'],
    summary: 'Verify an email address and create an authenticated session',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/EmailVerificationRequest' },
        },
      },
    },
    responses: {
      200: {
        description: 'Verified authenticated session.',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/AuthResponse' },
          },
        },
      },
      400: { $ref: '#/components/responses/ValidationError' },
    },
  },
};

openapiDocument.paths['/auth/email-verification/resend'] = {
  post: {
    tags: ['Authentication'],
    summary: 'Request a new email verification code',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/EmailAddressRequest' },
        },
      },
    },
    responses: {
      204: { description: 'Request accepted.' },
      400: { $ref: '#/components/responses/ValidationError' },
    },
  },
};

openapiDocument.components.schemas.GoogleCredentialRequest = {
  type: 'object',
  additionalProperties: false,
  required: ['credential'],
  properties: {
    credential: {
      type: 'string',
      description: 'Google Identity Services ID token.',
    },
  },
};

openapiDocument.components.schemas.GoogleRegistrationRequest = {
  type: 'object',
  additionalProperties: false,
  required: ['credential', 'username'],
  properties: {
    credential: {
      type: 'string',
      description: 'Google Identity Services ID token.',
    },
    username: {
      type: 'string',
      minLength: 3,
      maxLength: 255,
      pattern: '^[a-zA-Z0-9_]+$',
    },
  },
};

openapiDocument.components.schemas.EmailAddressRequest = {
  type: 'object',
  additionalProperties: false,
  required: ['email'],
  properties: {
    email: { type: 'string', format: 'email' },
  },
};

openapiDocument.components.schemas.EmailVerificationRequest = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'code'],
  properties: {
    email: { type: 'string', format: 'email' },
    code: { type: 'string', pattern: '^\\d{6}$' },
  },
};

openapiDocument.components.schemas.SetPasswordRequest = {
  type: 'object',
  additionalProperties: false,
  required: ['password'],
  properties: {
    password: {
      type: 'string',
      minLength: 12,
      maxLength: 128,
      format: 'password',
    },
  },
};

export default openapiDocument;
