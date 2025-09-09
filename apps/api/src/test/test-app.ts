import { Hono } from 'hono';
import { executionRoutes } from '../routes/executions';
import { healthRoutes } from '../routes/health';
import { webhookRoutes } from '../routes/webhooks';
import { workflowRoutes } from '../routes/workflows';
import { internalRoutes } from '../routes/internal';

export function createTestApp() {
  const app = new Hono();

  // API routes without middleware
  const apiV1 = app.basePath('/api/v1');

  apiV1.route('/', healthRoutes);
  apiV1.route('/workflows', workflowRoutes);
  apiV1.route('/executions', executionRoutes);
  apiV1.route('/webhooks', webhookRoutes);
  apiV1.route('/internal', internalRoutes);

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
