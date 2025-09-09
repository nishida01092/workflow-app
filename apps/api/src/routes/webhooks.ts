import { Hono } from 'hono';
import { Container } from '../config/container';
import type { IWorkflowUseCase } from '../usecase/interfaces/workflow.usecase';
import { env } from '../config/env';

export const webhookRoutes = new Hono();

// Helper function to get use case
function getWorkflowUseCase(): IWorkflowUseCase {
  const container = Container.getInstance();
  return container.getWorkflowUseCase();
}

// Trigger workflow execution via webhook
webhookRoutes.post('/:workflowId', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    const secret = c.req.header('X-Webhook-Secret');
    const payload = await c.req.json();

    // Get workflow to check if it exists and verify secret
    const workflow = await workflowUseCase.getWorkflow(workflowId);

    // Verify webhook secret if workflow has one configured
    if (workflow.webhookSecret && workflow.webhookSecret !== secret) {
      return c.json({ error: 'Invalid webhook secret' }, 401);
    }

    // Execute workflow with webhook trigger
    const execution = await workflowUseCase.executeWorkflow(workflowId, {
      type: 'webhook',
      data: payload,
    });

    return c.json(
      {
        executionId: execution.id,
        message: 'Workflow execution started',
      },
      202,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    if (message.includes('is not active')) {
      return c.json({ error: 'Workflow is not active' }, 400);
    }
    return c.json({ error: message }, 500);
  }
});

// Get webhook URL for a workflow
webhookRoutes.get('/:workflowId/url', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');

    // Verify workflow exists
    const workflow = await workflowUseCase.getWorkflow(workflowId);

    // Construct webhook URL
    const baseUrl = env.API_URL || `http://localhost:${env.PORT}`;
    const webhookUrl = `${baseUrl}/api/v1/webhooks/${workflowId}`;

    return c.json({
      url: webhookUrl,
      secret: workflow.webhookSecret,
      examplePayload: {
        event: 'example_event',
        data: {
          key: 'value',
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});

// Regenerate webhook secret
webhookRoutes.post('/:workflowId/regenerate-secret', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');

    // Generate new webhook secret
    const workflow = await workflowUseCase.generateWebhookSecret(workflowId);

    return c.json({
      secret: workflow.webhookSecret,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});
