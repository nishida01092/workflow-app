import { swaggerUI } from '@hono/swagger-ui';
import { apiReference } from '@scalar/hono-api-reference';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { timing } from 'hono/timing';

import { env } from './config/env';
import { requestIdMiddleware } from './middleware/request-logger';
import { requestLogger } from './middleware/request-logger';
import { errorHandler } from './middleware/error-handler';
import { executionRoutes } from './routes/executions';
import { healthRoutes } from './routes/health';
import { webhookRoutes } from './routes/webhooks';
import { workflowRoutes } from './routes/workflows';
import { internalRoutes } from './routes/internal';
import credentialsRouter from './routes/credentials';
import userFilesRouter, { initializeFileStorage } from './routes/user-files';
import { FileStorageService } from './services/file-storage';
import workflowExecutionRouter from './routes/workflow-execution';

export type AppType = ReturnType<typeof createApp>;

export function createApp() {
  const app = new Hono();
  
  // Initialize file storage service
  // Use Cloud Storage in production/dev, local storage for development
  const isProduction = process.env['NODE_ENV'] === 'production' || !!process.env['GCP_PROJECT_ID'];
  const fileStorageService = new FileStorageService({
    provider: isProduction ? 'gcs' : 'local',
    gcsBucket: isProduction ? 'workflow-app-dev-temp-files' : undefined,
    localPath: !isProduction ? '/tmp/uploads' : undefined,
    maxFileSize: 50 * 1024 * 1024, // 50MB
    ttl: 3600, // 1 hour
    useRedisCache: false
  });
  initializeFileStorage(fileStorageService);

  // Global middleware
  app.use('*', requestIdMiddleware);
  app.use('*', requestLogger);
  app.use('*', timing());
  app.use('*', compress());
  app.use('*', secureHeaders());
  app.use('*', errorHandler);

  // CORS configuration
  app.use(
    '*',
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      exposeHeaders: ['Content-Length'],
      maxAge: 86400,
    }),
  );

  // Rate limiting
  // Rate limiting removed - using GCP Cloud Armor instead

  // Serve OpenAPI spec from generated file
  app.get('/openapi.json', async (c) => {
    const fs = await import('fs/promises');
    const path = await import('path');
    const yaml = await import('js-yaml');

    const yamlPath = path.join(
      process.cwd(),
      'tsp-output/@typespec/openapi3/src/generated/openapi/openapi.yaml',
    );
    const yamlContent = await fs.readFile(yamlPath, 'utf-8');
    const openapiSpec = yaml.load(yamlContent) as Record<string, unknown>;

    return c.json(openapiSpec);
  });

  // Swagger UI
  app.get('/docs', swaggerUI({ url: '/openapi.json' }));

  // Scalar API Reference (alternative documentation)
  app.get(
    '/reference',
    apiReference({
      spec: {
        url: '/openapi.json',
      },
    }),
  );

  // API routes
  const apiV1 = app.basePath('/api/v1');

  apiV1.route('/', healthRoutes);
  apiV1.route('/workflows', workflowRoutes);
  apiV1.route('/executions', executionRoutes);
  apiV1.route('/webhooks', webhookRoutes);
  apiV1.route('/internal', internalRoutes);
  apiV1.route('/credentials', credentialsRouter);
  apiV1.route('/user-files', userFilesRouter);
  apiV1.route('/workflow-execution', workflowExecutionRouter);

  // Root endpoint
  app.get('/', (c) => {
    return c.json({
      name: 'workflow-app API',
      version: '1.0.0',
      documentation: '/docs',
      health: '/api/v1/health',
    });
  });

  return app;
}
