import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { extractRole } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import rootRouter from './routes/index';
import { setupSwagger } from './openapi/swagger';
import { runMigrations } from './db/migrations';

export function createApp() {
  runMigrations();

  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Attach role to every request from X-Role header
  app.use(extractRole);

  // Swagger UI and raw spec (before API routes, no auth required)
  setupSwagger(app);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Versioned API routes
  app.use('/api/v1', rootRouter);

  // 404 for unmatched routes
  app.use((req, res) => {
    res.status(404).json({
      error:   'Not Found',
      message: `${req.method} ${req.path} not found`,
    });
  });

  // Central error handler (must be last, 4-arg signature)
  app.use(errorHandler);

  return app;
}
