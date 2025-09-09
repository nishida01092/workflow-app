import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IExecutionUseCase } from '../../usecase/interfaces/execution.usecase';
import type { Execution, ExecutionStep } from '../../entity/execution';
import type { ExecutionLog } from '../../entity/log';
import { createTestApp } from '../../test/test-app';

// Use vi.hoisted to create mocks that can be used in vi.mock
const {
  mockExecutionUseCase,
  mockWorkflowUseCase,
  mockHealthUseCase,
  mockWorkflowExecutionUseCase,
} = vi.hoisted(() => {
  const mockExecutionUseCase = {
    listExecutions: vi.fn(),
    getExecution: vi.fn(),
    getExecutionSteps: vi.fn(),
    cancelExecution: vi.fn(),
    retryExecution: vi.fn(),
    getExecutionLogs: vi.fn(),
  } as IExecutionUseCase;

  const mockWorkflowUseCase = {
    listWorkflows: vi.fn(),
    createWorkflow: vi.fn(),
    getWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
    deleteWorkflow: vi.fn(),
    executeWorkflow: vi.fn(),
    generateWebhookSecret: vi.fn(),
    validateWorkflow: vi.fn(),
  };

  const mockHealthUseCase = {
    checkHealth: vi.fn().mockResolvedValue({
      status: 'healthy',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      services: {
        database: { status: 'up', latency: 1 },
      },
    }),
    getVersion: vi.fn().mockResolvedValue({
      version: '1.0.0',
      commit: 'abc123',
      buildTime: new Date().toISOString(),
      environment: 'test',
    }),
  };

  const mockWorkflowExecutionUseCase = {
    processNodeExecution: vi.fn(),
    handleStepCompletion: vi.fn(),
    handleStepFailure: vi.fn(),
  };

  return {
    mockExecutionUseCase,
    mockWorkflowUseCase,
    mockHealthUseCase,
    mockWorkflowExecutionUseCase,
  };
});

// Mock container
vi.mock('../../config/container', () => ({
  Container: {
    getInstance: () => ({
      getExecutionUseCase: () => mockExecutionUseCase,
      getWorkflowUseCase: () => mockWorkflowUseCase,
      getHealthUseCase: () => mockHealthUseCase,
      getWorkflowExecutionUseCase: () => mockWorkflowExecutionUseCase,
    }),
  },
}));

// Mock env to provide CORS_ORIGINS
vi.mock('../../config/env', () => ({
  env: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    CORS_ORIGINS: ['http://localhost:3000'],
    PORT: 3001,
    INTERNAL_API_SECRET: 'test-secret',
    RATE_LIMIT_WINDOW_MS: 60000,
    RATE_LIMIT_MAX_REQUESTS: 100,
  },
}));

// Mock OpenAPI spec loading
vi.mock('fs/promises', () => ({
  default: {
    readFile: vi.fn().mockResolvedValue(''),
  },
}));

vi.mock('js-yaml', () => ({
  default: {
    load: vi.fn().mockReturnValue({}),
  },
}));

describe('Execution Routes Integration', () => {
  let app: ReturnType<typeof createTestApp>;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createTestApp();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/v1/executions', () => {
    it('should list all executions', async () => {
      const mockExecutions: Execution[] = [
        {
          id: 'exec-1',
          workflowId: 'workflow-1',
          status: 'completed',
          trigger: { type: 'webhook', data: {} },
          startedAt: new Date(),
          completedAt: new Date(),
        },
        {
          id: 'exec-2',
          workflowId: 'workflow-1',
          status: 'processing',
          trigger: { type: 'webhook', data: {} },
          startedAt: new Date(),
        },
      ];

      vi.mocked(mockExecutionUseCase.listExecutions).mockResolvedValue(mockExecutions);

      const res = await app.request('/api/v1/executions');
      const data = (await res.json()) as { executions: Execution[] };

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('executions');
      expect(data.executions).toHaveLength(2);
      expect(mockExecutionUseCase.listExecutions).toHaveBeenCalledWith({
        workflowId: undefined,
        status: undefined,
        startDate: undefined,
        endDate: undefined,
        limit: undefined,
        offset: undefined,
      });
    });

    it('should filter executions by parameters', async () => {
      const mockExecutions: Execution[] = [
        {
          id: 'exec-1',
          workflowId: 'workflow-1',
          status: 'completed',
          trigger: { type: 'webhook', data: {} },
          startedAt: new Date(),
          completedAt: new Date(),
        },
      ];

      vi.mocked(mockExecutionUseCase.listExecutions).mockResolvedValue(mockExecutions);

      const res = await app.request(
        '/api/v1/executions?workflowId=workflow-1&status=completed&limit=10&offset=0',
      );
      const data = (await res.json()) as { executions: Execution[] };

      expect(res.status).toBe(200);
      expect(data.executions).toHaveLength(1);
      expect(mockExecutionUseCase.listExecutions).toHaveBeenCalledWith({
        workflowId: 'workflow-1',
        status: 'completed',
        startDate: undefined,
        endDate: undefined,
        limit: 10,
        offset: 0,
      });
    });

    it('should filter by date range', async () => {
      const mockExecutions: Execution[] = [];
      vi.mocked(mockExecutionUseCase.listExecutions).mockResolvedValue(mockExecutions);

      const startDate = '2024-01-01T00:00:00Z';
      const endDate = '2024-12-31T23:59:59Z';
      const res = await app.request(`/api/v1/executions?startDate=${startDate}&endDate=${endDate}`);

      expect(res.status).toBe(200);
      expect(mockExecutionUseCase.listExecutions).toHaveBeenCalledWith({
        workflowId: undefined,
        status: undefined,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        limit: undefined,
        offset: undefined,
      });
    });

    it('should handle errors in listExecutions', async () => {
      vi.mocked(mockExecutionUseCase.listExecutions).mockRejectedValue(
        new Error('Invalid query parameters'),
      );

      const res = await app.request('/api/v1/executions');
      const data = (await res.json()) as any;

      expect(res.status).toBe(400);
      expect(data).toHaveProperty('error', 'Invalid query parameters');
    });
  });

  describe('GET /api/v1/executions/:executionId', () => {
    it('should get execution details', async () => {
      const mockExecution: Execution = {
        id: 'exec-123',
        workflowId: 'workflow-1',
        status: 'completed',
        trigger: { type: 'webhook', data: { imageUrl: 'https://example.com/image.jpg' } },
        startedAt: new Date(),
        completedAt: new Date(),
      };

      vi.mocked(mockExecutionUseCase.getExecution).mockResolvedValue(mockExecution);

      const res = await app.request('/api/v1/executions/exec-123');
      const data = (await res.json()) as any;

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('execution');
      expect(data.execution.id).toBe('exec-123');
      expect(mockExecutionUseCase.getExecution).toHaveBeenCalledWith('exec-123');
    });

    it('should return 404 for non-existent execution', async () => {
      vi.mocked(mockExecutionUseCase.getExecution).mockRejectedValue(
        new Error('Execution not found'),
      );

      const res = await app.request('/api/v1/executions/non-existent');
      const data = (await res.json()) as any;

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Execution not found');
    });
  });

  describe('GET /api/v1/executions/:executionId/steps', () => {
    it('should get execution steps', async () => {
      const mockSteps: ExecutionStep[] = [
        {
          id: 'step-1',
          executionId: 'exec-123',
          nodeId: 'node-1',
          status: 'completed',
          input: { imageUrl: 'https://example.com/image.jpg' },
          output: { processedUrl: 'https://example.com/processed.jpg' },
          startedAt: new Date(),
          completedAt: new Date(),
        },
        {
          id: 'step-2',
          executionId: 'exec-123',
          nodeId: 'node-2',
          status: 'processing',
          input: { processedUrl: 'https://example.com/processed.jpg' },
          startedAt: new Date(),
          completedAt: null,
        },
      ];

      vi.mocked(mockExecutionUseCase.getExecutionSteps).mockResolvedValue(mockSteps);

      const res = await app.request('/api/v1/executions/exec-123/steps');
      const data = (await res.json()) as any;

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('steps');
      expect(data.steps).toHaveLength(2);
      expect(mockExecutionUseCase.getExecutionSteps).toHaveBeenCalledWith('exec-123');
    });

    it('should return 404 for non-existent execution steps', async () => {
      vi.mocked(mockExecutionUseCase.getExecutionSteps).mockRejectedValue(
        new Error('Execution not found'),
      );

      const res = await app.request('/api/v1/executions/non-existent/steps');
      const data = (await res.json()) as any;

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Execution not found');
    });
  });

  describe('POST /api/v1/executions/:executionId/cancel', () => {
    it('should cancel a running execution', async () => {
      const canceledExecution: Execution = {
        id: 'exec-123',
        workflowId: 'workflow-1',
        status: 'cancelled',
        trigger: { type: 'webhook', data: {} },
        startedAt: new Date(),
        completedAt: new Date(),
        error: { message: 'Cancelled by user' },
      };

      vi.mocked(mockExecutionUseCase.cancelExecution).mockResolvedValue(canceledExecution);

      const res = await app.request('/api/v1/executions/exec-123/cancel', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('execution');
      expect(data.execution.status).toBe('cancelled');
      expect(mockExecutionUseCase.cancelExecution).toHaveBeenCalledWith('exec-123');
    });

    it('should return 404 when canceling non-existent execution', async () => {
      vi.mocked(mockExecutionUseCase.cancelExecution).mockRejectedValue(
        new Error('Execution not found'),
      );

      const res = await app.request('/api/v1/executions/non-existent/cancel', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Execution not found');
    });

    it('should return 409 when execution cannot be cancelled', async () => {
      vi.mocked(mockExecutionUseCase.cancelExecution).mockRejectedValue(
        new Error('Cannot cancel completed execution'),
      );

      const res = await app.request('/api/v1/executions/exec-123/cancel', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(409);
      expect(data).toHaveProperty('error', 'Cannot cancel completed execution');
    });
  });

  describe('POST /api/v1/executions/:executionId/retry', () => {
    it('should retry a failed execution', async () => {
      const retriedExecution: Execution = {
        id: 'exec-456',
        workflowId: 'workflow-1',
        status: 'queued',
        trigger: { type: 'webhook', data: {} },
        startedAt: new Date(),
      };

      vi.mocked(mockExecutionUseCase.retryExecution).mockResolvedValue(retriedExecution);

      const res = await app.request('/api/v1/executions/exec-123/retry', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(201);
      expect(data).toHaveProperty('execution');
      expect(data.execution.status).toBe('queued');
      expect(mockExecutionUseCase.retryExecution).toHaveBeenCalledWith('exec-123');
    });

    it('should return 404 when retrying non-existent execution', async () => {
      vi.mocked(mockExecutionUseCase.retryExecution).mockRejectedValue(
        new Error('Execution not found'),
      );

      const res = await app.request('/api/v1/executions/non-existent/retry', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Execution not found');
    });

    it('should return 409 when execution cannot be retried', async () => {
      vi.mocked(mockExecutionUseCase.retryExecution).mockRejectedValue(
        new Error('Can only retry failed or cancelled executions'),
      );

      const res = await app.request('/api/v1/executions/exec-123/retry', {
        method: 'POST',
      });
      const data = (await res.json()) as any;

      expect(res.status).toBe(409);
      expect(data).toHaveProperty('error', 'Can only retry failed or cancelled executions');
    });
  });

  describe('GET /api/v1/executions/:executionId/logs', () => {
    it('should get execution logs', async () => {
      const mockLogs: ExecutionLog[] = [
        {
          id: 'log-1',
          executionId: 'exec-123',
          timestamp: new Date(),
          level: 'info',
          nodeId: 'node-1',
          message: 'Processing started',
          metadata: {},
        },
        {
          id: 'log-2',
          executionId: 'exec-123',
          timestamp: new Date(),
          level: 'error',
          nodeId: 'node-1',
          message: 'Processing failed',
          metadata: { error: 'Invalid image format' },
        },
      ];

      vi.mocked(mockExecutionUseCase.getExecutionLogs).mockResolvedValue(mockLogs);

      const res = await app.request('/api/v1/executions/exec-123/logs');
      const data = (await res.json()) as { executionId: string; entries: ExecutionLog[] };

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('executionId', 'exec-123');
      expect(data).toHaveProperty('entries');
      expect(data.entries).toHaveLength(2);
      expect(mockExecutionUseCase.getExecutionLogs).toHaveBeenCalledWith('exec-123', undefined);
    });

    it('should get last N logs with tail parameter', async () => {
      const mockLogs: ExecutionLog[] = [
        {
          id: 'log-1',
          executionId: 'exec-123',
          timestamp: new Date(),
          level: 'info',
          nodeId: 'node-1',
          message: 'Last log entry',
          metadata: {},
        },
      ];

      vi.mocked(mockExecutionUseCase.getExecutionLogs).mockResolvedValue(mockLogs);

      const res = await app.request('/api/v1/executions/exec-123/logs?tail=10');

      expect(res.status).toBe(200);
      expect(mockExecutionUseCase.getExecutionLogs).toHaveBeenCalledWith('exec-123', 10);
    });

    it('should return 404 for non-existent execution logs', async () => {
      vi.mocked(mockExecutionUseCase.getExecutionLogs).mockRejectedValue(
        new Error('Execution not found'),
      );

      const res = await app.request('/api/v1/executions/non-existent/logs');
      const data = (await res.json()) as any;

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Execution not found');
    });
  });
});
