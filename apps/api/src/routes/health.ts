import { Hono } from 'hono';
import { Container } from '../config/container';
import type { IHealthUseCase } from '../usecase/interfaces/health.usecase';

export const healthRoutes = new Hono();

// Helper function to get use case
function getHealthUseCase(): IHealthUseCase {
  const container = Container.getInstance();
  return container.getHealthUseCase();
}

// Health check endpoint
healthRoutes.get('/health', async (c) => {
  const healthUseCase = getHealthUseCase();
  const healthResult = await healthUseCase.checkHealth();
  // Return 200 for degraded (initializing) status to allow Cloud Run to continue startup
  const statusCode = healthResult.status === 'unhealthy' ? 503 : 200;
  return c.json(healthResult, statusCode);
});

// Startup probe endpoint - simpler check for Cloud Run startup
healthRoutes.get('/startup', async (c) => {
  // Just check if the server is running, don't check database
  return c.json({ status: 'ok' }, 200);
});

// Metrics endpoint
healthRoutes.get('/metrics', async (c) => {
  // TODO: Implement proper Prometheus metrics
  const metrics = `
# HELP api_requests_total Total number of API requests
# TYPE api_requests_total counter
api_requests_total{method="GET",status="200"} 0

# HELP api_request_duration_seconds API request duration in seconds
# TYPE api_request_duration_seconds histogram
api_request_duration_seconds_bucket{le="0.1"} 0
api_request_duration_seconds_bucket{le="0.5"} 0
api_request_duration_seconds_bucket{le="1"} 0
api_request_duration_seconds_bucket{le="+Inf"} 0
api_request_duration_seconds_sum 0
api_request_duration_seconds_count 0

# HELP workflow_executions_total Total number of workflow executions
# TYPE workflow_executions_total counter
workflow_executions_total{status="completed"} 0
workflow_executions_total{status="failed"} 0

# HELP image_processing_duration_seconds Image processing duration in seconds
# TYPE image_processing_duration_seconds histogram
image_processing_duration_seconds_bucket{le="1"} 0
image_processing_duration_seconds_bucket{le="2"} 0
image_processing_duration_seconds_bucket{le="5"} 0
image_processing_duration_seconds_bucket{le="+Inf"} 0
image_processing_duration_seconds_sum 0
image_processing_duration_seconds_count 0
`.trim();

  return c.text(metrics, 200, {
    'Content-Type': 'text/plain; version=0.0.4',
  });
});

// Version endpoint
healthRoutes.get('/version', async (c) => {
  const healthUseCase = getHealthUseCase();
  const versionInfo = healthUseCase.getVersion();
  return c.json(versionInfo);
});
