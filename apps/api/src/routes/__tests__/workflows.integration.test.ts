import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IWorkflowUseCase } from '../../usecase/interfaces/workflow.usecase';
import type { Workflow } from '../../entity/workflow';
import type { Execution, ExecutionTrigger } from '../../entity/execution';
import { createTestApp } from '../../test/test-app';

// Use vi.hoisted to make mocks available to vi.mock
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

describe('Workflow Routes Integration', () => {
  let app: ReturnType<typeof createTestApp>;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createTestApp();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/v1/workflows', () => {
    it('should list all workflows', async () => {
      const mockWorkflows: Workflow[] = [
        {
          id: '1',
          name: 'Test Workflow 1',
          description: 'Description 1',
          nodes: [],
          edges: [],
          config: {},
          status: 'active',
          webhookSecret: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '2',
          name: 'Test Workflow 2',
          description: 'Description 2',
          nodes: [],
          edges: [],
          config: {},
          status: 'draft',
          webhookSecret: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(mockWorkflowUseCase.listWorkflows).mockResolvedValue(mockWorkflows);

      const res = await app.request('/api/v1/workflows');
      const response = (await res.json()) as { data: Workflow[] };
      const data = response.data;

      expect(res.status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(2);
      expect(mockWorkflowUseCase.listWorkflows).toHaveBeenCalledWith(undefined);
    });

    it('should filter workflows by status', async () => {
      const mockWorkflows: Workflow[] = [
        {
          id: '1',
          name: 'Active Workflow',
          description: 'Description',
          nodes: [],
          edges: [],
          config: {},
          status: 'active',
          webhookSecret: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(mockWorkflowUseCase.listWorkflows).mockResolvedValue(mockWorkflows);

      const res = await app.request('/api/v1/workflows?status=active');
      const response = (await res.json()) as { data: Workflow[] };
      const data = response.data;

      expect(res.status).toBe(200);
      expect(data).toHaveLength(1);
      expect(mockWorkflowUseCase.listWorkflows).toHaveBeenCalledWith('active');
    });

    it('should handle errors in listWorkflows', async () => {
      vi.mocked(mockWorkflowUseCase.listWorkflows).mockRejectedValue(new Error('Database error'));

      const res = await app.request('/api/v1/workflows');
      const data = await res.json();

      expect(res.status).toBe(500);
      expect(data).toHaveProperty('error', 'Database error');
    });
  });

  describe('POST /api/v1/workflows', () => {
    it('should create a new workflow', async () => {
      const newWorkflow = {
        name: 'New Workflow',
        description: 'Test description',
        nodes: [
          {
            id: 'node-1',
            type: 'webhook-trigger',
            position: { x: 100, y: 100 },
            data: {},
          },
        ],
        edges: [],
      };

      const createdWorkflow: Workflow = {
        id: 'generated-id',
        ...newWorkflow,
        config: {},
        status: 'draft',
        webhookSecret: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.createWorkflow).mockResolvedValue(createdWorkflow);

      const res = await app.request('/api/v1/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newWorkflow),
      });
      const data = (await res.json()) as Workflow;

      expect(res.status).toBe(201);
      expect(data).toMatchObject({
        id: 'generated-id',
        name: 'New Workflow',
        status: 'draft',
      });
      expect(mockWorkflowUseCase.createWorkflow).toHaveBeenCalledWith(newWorkflow);
    });

    it('should handle validation errors', async () => {
      vi.mocked(mockWorkflowUseCase.createWorkflow).mockRejectedValue(
        new Error('Validation error: name is required'),
      );

      const res = await app.request('/api/v1/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data).toHaveProperty('error', 'Validation error: name is required');
    });
  });

  describe('GET /api/v1/workflows/:workflowId', () => {
    it('should get a single workflow', async () => {
      const workflow: Workflow = {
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

      vi.mocked(mockWorkflowUseCase.getWorkflow).mockResolvedValue(workflow);

      const res = await app.request('/api/v1/workflows/workflow-123');
      const data = (await res.json()) as Workflow;

      expect(res.status).toBe(200);
      expect(data.id).toBe('workflow-123');
      expect(mockWorkflowUseCase.getWorkflow).toHaveBeenCalledWith('workflow-123');
    });

    it('should return 404 for non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.getWorkflow).mockRejectedValue(new Error('Workflow not found'));

      const res = await app.request('/api/v1/workflows/non-existent');
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });

  describe('PUT /api/v1/workflows/:workflowId', () => {
    it('should update a workflow', async () => {
      const updateData = {
        name: 'Updated Workflow',
        status: 'active' as const,
      };

      const updatedWorkflow: Workflow = {
        id: 'workflow-123',
        name: 'Updated Workflow',
        description: 'Description',
        nodes: [],
        edges: [],
        config: {},
        status: 'active',
        webhookSecret: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockWorkflowUseCase.updateWorkflow).mockResolvedValue(updatedWorkflow);

      const res = await app.request('/api/v1/workflows/workflow-123', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });
      const data = (await res.json()) as Workflow;

      expect(res.status).toBe(200);
      expect(data.name).toBe('Updated Workflow');
      expect(data.status).toBe('active');
      expect(mockWorkflowUseCase.updateWorkflow).toHaveBeenCalledWith('workflow-123', updateData);
    });

    it('should return 404 when updating non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.updateWorkflow).mockRejectedValue(
        new Error('Workflow not found'),
      );

      const res = await app.request('/api/v1/workflows/non-existent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });

  describe('DELETE /api/v1/workflows/:workflowId', () => {
    it('should delete a workflow', async () => {
      vi.mocked(mockWorkflowUseCase.deleteWorkflow).mockResolvedValue(undefined);

      const res = await app.request('/api/v1/workflows/workflow-123', {
        method: 'DELETE',
      });

      expect(res.status).toBe(204);
      expect(await res.text()).toBe('');
      expect(mockWorkflowUseCase.deleteWorkflow).toHaveBeenCalledWith('workflow-123');
    });

    it('should return 404 when deleting non-existent workflow', async () => {
      vi.mocked(mockWorkflowUseCase.deleteWorkflow).mockRejectedValue(
        new Error('Workflow not found'),
      );

      const res = await app.request('/api/v1/workflows/non-existent', {
        method: 'DELETE',
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });

  describe('POST /api/v1/workflows/:workflowId/execute', () => {
    it('should execute a workflow', async () => {
      const trigger: ExecutionTrigger = {
        type: 'webhook',
        data: { imageUrl: 'https://example.com/image.jpg' },
      };

      const execution: Execution = {
        id: 'exec-123',
        workflowId: 'workflow-123',
        status: 'queued',
        trigger,
        startedAt: new Date(),
        completedAt: null,
      };

      vi.mocked(mockWorkflowUseCase.executeWorkflow).mockResolvedValue(execution);

      const res = await app.request('/api/v1/workflows/workflow-123/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger }),
      });
      const data = (await res.json()) as Execution;

      expect(res.status).toBe(201);
      expect(data.id).toBe('exec-123');
      expect(mockWorkflowUseCase.executeWorkflow).toHaveBeenCalledWith('workflow-123', trigger);
    });

    it('should handle workflow not found during execution', async () => {
      vi.mocked(mockWorkflowUseCase.executeWorkflow).mockRejectedValue(
        new Error('Workflow not found'),
      );

      const res = await app.request('/api/v1/workflows/non-existent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger: {} }),
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });

  describe('POST /api/v1/workflows/:workflowId/webhook-secret', () => {
    it('should generate webhook secret', async () => {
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

      const res = await app.request('/api/v1/workflows/workflow-123/webhook-secret', {
        method: 'POST',
      });
      const data = (await res.json()) as { webhookSecret: string };

      expect(res.status).toBe(200);
      expect(data).toHaveProperty('webhookSecret', 'new-secret-key');
      expect(mockWorkflowUseCase.generateWebhookSecret).toHaveBeenCalledWith('workflow-123');
    });

    it('should handle workflow not found when generating secret', async () => {
      vi.mocked(mockWorkflowUseCase.generateWebhookSecret).mockRejectedValue(
        new Error('Workflow not found'),
      );

      const res = await app.request('/api/v1/workflows/non-existent/webhook-secret', {
        method: 'POST',
      });
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data).toHaveProperty('error', 'Workflow not found');
    });
  });
});
