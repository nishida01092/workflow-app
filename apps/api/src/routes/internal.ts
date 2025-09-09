import { Hono } from 'hono';
import { Container } from '../config/container';
import type { IWorkflowExecutionUseCase } from '../usecase/interfaces/workflow-execution.usecase';

export const internalRoutes = new Hono();

// Helper function to get use case
function getWorkflowExecutionUseCase(): IWorkflowExecutionUseCase {
  const container = Container.getInstance();
  return container.getWorkflowExecutionUseCase();
}

// Middleware to verify service account authentication
// In production, Cloud Run automatically handles service-to-service authentication
// through IAM permissions. Only authorized service accounts can access these endpoints.
internalRoutes.use('*', async (_c, next) => {
  // In GCP Cloud Run, authentication is handled at the infrastructure level
  // Service accounts must have roles/run.invoker permission to access these endpoints

  // For local development, we allow all requests
  // In production, Cloud Run IAM will block unauthorized requests before they reach here
  const isProduction = process.env['NODE_ENV'] === 'production';
  const isGCP = process.env['GCP_PROJECT_ID'];

  if (isProduction && isGCP) {
    // In production GCP environment, trust the IAM layer
    // The request has already been authenticated by Cloud Run
    return await next();
  }

  // For local development, allow all internal requests
  return await next();
});

// Handle step completion
internalRoutes.post('/executions/:executionId/steps/:stepId/complete', async (c) => {
  try {
    const workflowExecutionUseCase = getWorkflowExecutionUseCase();
    const { executionId, stepId } = c.req.param();
    const { output } = await c.req.json();

    await workflowExecutionUseCase.handleStepCompletion(executionId, stepId, output);

    return c.json({ success: true }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});

// Handle step failure
internalRoutes.post('/executions/:executionId/steps/:stepId/fail', async (c) => {
  try {
    const workflowExecutionUseCase = getWorkflowExecutionUseCase();
    const { executionId, stepId } = c.req.param();
    const { error } = await c.req.json();

    await workflowExecutionUseCase.handleStepFailure(executionId, stepId, error);

    return c.json({ success: true }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});
