import { createApp } from './app';
import { config } from './config';

const app = createApp();

app.listen(config.port, () => {
  console.log(`Clinic API running on http://localhost:${config.port}`);
  console.log(`Swagger UI:          http://localhost:${config.port}/api-docs`);
  console.log(`Health check:        http://localhost:${config.port}/health`);
});
