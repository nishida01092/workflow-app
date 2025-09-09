import { serve } from '@hono/node-server';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { initDatabase } from '../repository/db.js';

export async function startServer() {
  // Initialize database connection for Cloud Run
  if (env.GCP_PROJECT_ID && process.env['K_SERVICE']) {
    logger.info('Initializing database connection for Cloud Run...');
    await initDatabase();
  }

  const app = createApp();

  const server = serve({
    fetch: app.fetch,
    port: env.PORT,
    hostname: env.HOST,
  });

  logger.info(`🚀 Server is running on http://${env.HOST}:${env.PORT}`);
  logger.info(`📚 API documentation available at http://${env.HOST}:${env.PORT}/docs`);

  process.on('SIGTERM', () => {
    logger.info('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    logger.info('SIGINT signal received: closing HTTP server');
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
  });
}
