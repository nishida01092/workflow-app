import { Hono } from 'hono';
import { Container } from '../config/container';
import type { IWorkflowUseCase } from '../usecase/interfaces/workflow.usecase';

export const workflowRoutes = new Hono();

// Helper function to get use case
function getWorkflowUseCase(): IWorkflowUseCase {
  const container = Container.getInstance();
  return container.getWorkflowUseCase();
}

// List all workflows
workflowRoutes.get('/', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const { page = '1', limit = '20', status } = c.req.query();

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    const workflows = await workflowUseCase.listWorkflows(status as any);

    // Calculate pagination
    const total = workflows.length;
    const totalPages = Math.ceil(total / limitNum);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedData = workflows.slice(startIndex, endIndex);

    // Return paginated response to match TypeSpec definition
    return c.json({
      data: paginatedData,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages,
    });
  } catch (error) {
    console.error('Error in GET /workflows:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});

// Create a new workflow
workflowRoutes.post('/', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const body = await c.req.json();
    const workflow = await workflowUseCase.createWorkflow(body);
    // Return workflow directly to match TypeSpec definition
    return c.json(workflow, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 400);
  }
});

// Get a single workflow by ID
workflowRoutes.get('/:workflowId', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    const workflow = await workflowUseCase.getWorkflow(workflowId);
    // Return workflow directly to match TypeSpec definition
    return c.json(workflow);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});

// Update a workflow
workflowRoutes.put('/:workflowId', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    const body = await c.req.json();
    const workflow = await workflowUseCase.updateWorkflow(workflowId, body);
    // Return workflow directly to match TypeSpec definition
    return c.json(workflow);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 400);
  }
});

// Delete a workflow
workflowRoutes.delete('/:workflowId', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    await workflowUseCase.deleteWorkflow(workflowId);
    return c.body(null, 204);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});

// Execute a workflow
workflowRoutes.post('/:workflowId/execute', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    const body = await c.req.json();
    const execution = await workflowUseCase.executeWorkflow(workflowId, body.trigger);
    // Return execution directly to match TypeSpec definition
    return c.json(execution, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 400);
  }
});

// Generate webhook secret
workflowRoutes.post('/:workflowId/webhook-secret', async (c) => {
  try {
    const workflowUseCase = getWorkflowUseCase();
    const workflowId = c.req.param('workflowId');
    const workflow = await workflowUseCase.generateWebhookSecret(workflowId);
    return c.json({ webhookSecret: workflow.webhookSecret });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});
