import { Hono } from 'hono';
import { Container } from '../config/container';
import type { IExecutionUseCase } from '../usecase/interfaces/execution.usecase';

export const executionRoutes = new Hono();

// Helper function to get use case
function getExecutionUseCase(): IExecutionUseCase {
  const container = Container.getInstance();
  return container.getExecutionUseCase();
}

// List executions with filters
executionRoutes.get('/', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const { workflowId, status, startDate, endDate, limit, offset } = c.req.query();

    const params = {
      workflowId,
      status: status as any,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      limit: limit ? parseInt(limit) : undefined,
      offset: offset ? parseInt(offset) : undefined,
    };

    const executions = await executionUseCase.listExecutions(params);
    return c.json({ executions });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 400);
  }
});

// Get execution details
executionRoutes.get('/:executionId', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const executionId = c.req.param('executionId');
    const execution = await executionUseCase.getExecution(executionId);
    return c.json({ execution });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});

// Get execution steps
executionRoutes.get('/:executionId/steps', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const executionId = c.req.param('executionId');
    const steps = await executionUseCase.getExecutionSteps(executionId);
    return c.json({ steps });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});

// Cancel a running execution
executionRoutes.post('/:executionId/cancel', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const executionId = c.req.param('executionId');
    const execution = await executionUseCase.cancelExecution(executionId);
    return c.json({ execution });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    if (message.includes('Cannot cancel')) {
      return c.json({ error: message }, 409);
    }
    return c.json({ error: message }, 500);
  }
});

// Retry a failed execution
executionRoutes.post('/:executionId/retry', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const executionId = c.req.param('executionId');
    const execution = await executionUseCase.retryExecution(executionId);
    return c.json({ execution }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    if (message.includes('Can only retry') || message.includes('is not active')) {
      return c.json({ error: message }, 409);
    }
    return c.json({ error: message }, 500);
  }
});

// Get execution logs
executionRoutes.get('/:executionId/logs', async (c) => {
  try {
    const executionUseCase = getExecutionUseCase();
    const executionId = c.req.param('executionId');
    const { tail } = c.req.query();

    const logs = await executionUseCase.getExecutionLogs(
      executionId,
      tail ? parseInt(tail) : undefined,
    );

    return c.json({
      executionId,
      entries: logs.map((log) => ({
        timestamp: log.timestamp,
        level: log.level,
        nodeId: log.nodeId,
        message: log.message,
        metadata: log.metadata,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message.includes('not found')) {
      return c.json({ error: message }, 404);
    }
    return c.json({ error: message }, 500);
  }
});
