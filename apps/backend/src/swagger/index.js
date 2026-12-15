import swaggerUi from 'swagger-ui-express';
import openapiDocument from './openapi.js';

export const swaggerServe = swaggerUi.serve;

export const swaggerSetup = swaggerUi.setup(openapiDocument, {
  customSiteTitle: 'Truco API Documentation',
  swaggerOptions: {
    persistAuthorization: true,
  },
});
