import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import type { Express } from 'express';
import { swaggerOptions } from './spec';

export function setupSwagger(app: Express): void {
  const spec = swaggerJsdoc(swaggerOptions);

  // Raw JSON spec — useful for Postman import / code generation
  app.get('/api-docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(spec);
  });

  // Swagger UI
  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: 'Clinic API Docs',
      swaggerOptions: { persistAuthorization: true },
    }),
  );
}
