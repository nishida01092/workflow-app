import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IWorkflowUseCase } from '../../usecase/interfaces/workflow.usecase';
import type { Workflow } from '../../entity/workflow';
import type { Execution } from '../../entity/execution';
import { createTestApp } from '../../test/test-app';

// Use vi.hoisted to create mocks that can be used in vi.mock
const {
  mockWorkflowUseCase,
  mockExecutionUseCase,
  mockHealthUseCase,
  mockWorkflowExecutionUseCase,
} = vi.hoisted(() => {
  const mockWorkflowUseCase = {
    listWorkflows: vi.fn(),
    createWorkflow: vi.fn(),
    getWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
    deleteWorkflow: vi.fn(),
    executeWorkflow: vi.fn(),
    generateWebhookSecret: vi.fn(),
    validateWorkflow: vi.fn(),
  } as IWorkflowUseCase;

  const mockExecutionUseCase = {
    listExecutions: vi.fn(),
    getExecution: vi.fn(),
    getExecutionSteps: vi.fn(),
    cancelExecution: vi.fn(),
    retryExecution: vi.fn(),
    getExecutionLogs: vi.fn(),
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
    mockWorkflowUseCase,
    mockExecutionUseCase,
    mockHealthUseCase,
    mockWorkflowExecutionUseCase,
  };
});

// Mock container
vi.mock('../../config/container', () => ({
  Container: {
    getInstance: () => ({
      getWorkflowUseCase: () => mockWorkflowUseCase,
      getExecutionUseCase: () => mockExecutionUseCase,
      getHealthUseCase: () => mockHealthUseCase,
      getWorkflowExecutionUseCase: () => mockWorkflowExecutionUseCase,
    }),
  },
}));

// Mock env
vi.mock('../../config/env', () => ({
  env: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    CORS_ORIGINS: ['http://localhost:3000'],
    API_URL: 'https://api.workflow-app.com',
    PORT: 8787,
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

describe('Webhook Routes Integration', () => {
  let app: ReturnType<typeof createTestApp>;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createTestApp();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('POST /api/v1/webhooks/:workflowId', () => {
    it('should trigger workflow execution with valid webhook', async () => {
      const mockWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: 'secret-key',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockExecution: Execution = {
        id: 'exec-123',
        workflowId: 'workflow-123',
        status: 'queued',
        trigger: {
          type: 'webhook',
          data: { imageUrl: 'https://example.com/image.jpg' },
        },
        startedAt: new Date(),
        completedAt: null,
      };

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(mockWorkflow);
      vi.mocked(mockWorkflowUseCase.executeWorkflow).mockResolvedValue(mockExecution);

      const payload = { imageUrl: 'https://example.com/image.jpg' };
      const res = await app.request('/api/v1/webhooks/workflow-123', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': 'secret-key',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      expect(res.status).toBe(202);
      expect(data).toMatchObject({
        executionId: 'exec-123',
        message: 'Workflow execution started',
      });
      expect(mockWorkflowUseCase.getWorkflow).toHaveBeenCalledWith('workflow-123');
      expect(mockWorkflowUseCase.executeWorkflow).toHaveBeenCalledWith('workflow-123', {
        type: 'webhook',
        data: payload,
      });
    });

    it('should trigger workflow without secret when not configured', async () => {
      const mockWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: null, // No secret configured
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockExecution: Execution = {
        id: 'exec-456',
        workflowId: 'workflow-123',
        status: 'queued',
        trigger: { type: 'webhook', data: {} },
        startedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(mockWorkflow);
      vi.mocked(mockWorkflowUseCase.executeWorkflow).mockResolvedValue(mockExecution);

      const res = await app.request('/api/v1/webhooks/workflow-123', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 'data' }),
      });
      const data = (await res.json()) as { executionId: string };

      expect(res.status).toBe(202);
      expect(data.executionId).toBe('exec-456');
    });

    it('should reject webhook with invalid secret', async () => {
      const mockWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: 'correct-secret',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(mockWorkflow);

      const res = await app.request('/api/v1/webhooks/workflow-123', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': 'wrong-secret',
        },
        body: JSON.stringify({ test: 'data' }),
      });
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data).toHaveProperty('error', 'Invalid webhook secret');
      expect(mockWorkflowUseCase.executeWorkflow).not.toHaveBeenCalled();
    });

    it('should return 404 for non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.getWorkflow).mockRejectedValue(new Error('Workflow not found'));

      const res = await app.request('/api/v1/webhooks/non-existent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 'data' }),
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });

    it('should reject inactive workflow', async () => {
      const mockWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'inactive',
        webhookSecret: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(mockWorkflow);
      vi.mocked(mockWorkflowUseCase.executeWorkflow).mockRejectedValue(
        new Error('Workflow is not active'),
      );

      const res = await app.request('/api/v1/webhooks/workflow-123', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 'data' }),
      });
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data).toHaveProperty('error', 'Workflow is not active');
    });
  });

  describe('GET /api/v1/webhooks/:workflowId/url', () => {
    it('should get webhook URL and secret', async () => {
      const mockWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: 'secret-key',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(mockWorkflow);

      const res = await app.request('/api/v1/webhooks/workflow-123/url');
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({
        url: 'https://api.workflow-app.com/api/v1/webhooks/workflow-123',
        secret: 'secret-key',
        examplePayload: {
          event: 'example_event',
          data: {
            key: 'value',
          },
        },
      });
      expect(mockWorkflowUseCase.getWorkflow).toHaveBeenCalledWith('workflow-123');
    });

    it('should return 404 for non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.getWorkflow).mockRejectedValue(new Error('Workflow not found'));

      const res = await app.request('/api/v1/webhooks/non-existent/url');
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });

  describe('POST /api/v1/webhooks/:workflowId/regenerate-secret', () => {
    it('should regenerate webhook secret', async () => {
      const updatedWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Test Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: 'new-secret-key',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.generateWebhookSecret).mockResolvedValue(updatedWorkflow);

      const res = await app.request('/api/v1/webhooks/workflow-123/regenerate-secret', {
        method: 'POST',
      });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({
        secret: 'new-secret-key',
      });
      expect(mockWorkflowUseCase.generateWebhookSecret).toHaveBeenCalledWith('workflow-123');
    });

    it('should return 404 for non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.generateWebhookSecret).mockRejectedValue(
        new Error('Workflow not found'),
      );

      const res = await app.request('/api/v1/webhooks/non-existent/regenerate-secret', {
        method: 'POST',
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });

    it('should handle other errors', async () => {
      vi.mocked(mockWorkflowUseCase.generateWebhookSecret).mockRejectedValue(
        new Error('Database connection failed'),
      );

      const res = await app.request('/api/v1/webhooks/workflow-123/regenerate-secret', {
        method: 'POST',
      });
      const data = await res.json();

      expect(res.status).toBe(500);
      expect(data).toHaveProperty('error', 'Database connection failed');
    });
  });
});
