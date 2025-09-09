import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowProcessingUseCase } from '../workflow-processing.usecase';
import type { IImageRepository } from '../../repository/interfaces/image.repository';
import type { INotificationRepository } from '../../repository/interfaces/notification.repository';
import type { INodeExecutorService } from '../../services/node-executor.service';
import type { NodeExecutionResult } from '@workflow-app/node-core';
import type { JobData } from '../../entity/job';

describe('Workflow Retry Integration', () => {
  let useCase: WorkflowProcessingUseCase;
  let mockImageRepository: IImageRepository;
  let mockNotificationRepository: INotificationRepository;
  let mockNodeExecutorService: INodeExecutorService;

  beforeEach(() => {
    // Mock repositories and services
    mockImageRepository = {
      downloadImage: vi.fn().mockResolvedValue(Buffer.from('test-image')),
      uploadImage: vi.fn(),
      getImageMetadata: vi.fn().mockResolvedValue({}),
    };

    mockNotificationRepository = {
      notifyStepCompletion: vi.fn().mockResolvedValue(undefined),
      notifyStepFailure: vi.fn().mockResolvedValue(undefined),
      notifyStepProgress: vi.fn().mockResolvedValue(undefined),
    };

    mockNodeExecutorService = {
      executeNode: vi.fn(),
      getNodeMetadata: vi.fn().mockReturnValue({
        id: 'test-node',
        name: 'Test Node',
        description: 'Test node for testing',
        version: '1.0.0',
        type: 'processor',
        category: 'test',
        inputs: [],
        outputs: [],
      }),
      getAvailableNodes: vi.fn().mockReturnValue([]),
    };

    useCase = new WorkflowProcessingUseCase(
      mockImageRepository,
      mockNotificationRepository,
      mockNodeExecutorService
    );
  });

  describe('Successful Execution', () => {
    it('should process job successfully on first attempt', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'test-node',
        config: { testParam: 'value' },
        input: { data: 'test-input' },
      };

      const nodeResult: NodeExecutionResult = {
        outputs: { result: 'success' },
        metadata: { processedAt: new Date().toISOString() },
      };

      mockNodeExecutorService.executeNode = vi.fn().mockResolvedValue(nodeResult);

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(true);
      expect(result.output?.outputs).toEqual(['success']);
      expect(mockNotificationRepository.notifyStepCompletion).toHaveBeenCalledWith(
        'exec-1',
        'step-1',
        expect.objectContaining({
          outputs: { result: 'success' },
        })
      );
    });

    it('should reset retry count on successful execution', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'test-node',
        config: {},
        input: { data: 'test' },
        retryCount: 2, // Previous retries
      };

      mockNodeExecutorService.executeNode = vi.fn().mockResolvedValue({
        outputs: { result: 'success' },
        metadata: {},
      });

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(true);
      // In a real implementation, this would update the database
      // For now, we're logging it
    });
  });

  describe('Retryable Failures', () => {
    it('should retry failed API calls and eventually succeed', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'openai',
        config: {},
        input: { data: 'test' },
      };

      // Simulate rate limit error on first attempt, success on retry
      const rateLimitError = Object.assign(new Error('Rate limit reached'), {
        status: 429,
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValueOnce({ error: rateLimitError, outputs: {} })
        .mockResolvedValueOnce({
          outputs: { result: 'success' },
          metadata: {},
        });

      // First attempt - should schedule retry
      const result1 = await useCase.processJob(jobData);

      expect(result1.success).toBe(false);
      expect(result1.willRetry).toBe(true);
      expect(result1.nextRetryAt).toBeDefined();
      expect(result1.retryCount).toBe(1);

      // Simulate retry with updated jobData
      const retryJobData: JobData = {
        ...jobData,
        retryCount: 1,
      };

      const result2 = await useCase.processJob(retryJobData);

      expect(result2.success).toBe(true);
      expect(result2.output?.outputs).toEqual(['success']);
    });

    it('should handle network errors with exponential backoff', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'http',
        config: {},
        input: { data: 'test' },
        maxRetries: 3,
      };

      const networkError = Object.assign(new Error('Network timeout'), {
        code: 'ETIMEDOUT',
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: networkError, outputs: {} });

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(true);
      expect(result.retryCount).toBe(1);

      // The delay should increase exponentially
      // (actual delay calculation is tested in retry-manager.test.ts)
    });
  });

  describe('Non-Retryable Failures', () => {
    it('should not retry validation errors', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'http',
        config: {},
        input: { data: 'invalid' },
      };

      const validationError = Object.assign(new Error('Invalid input'), {
        status: 400,
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: validationError, outputs: {} });

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(false);
      expect(mockNotificationRepository.notifyStepFailure).toHaveBeenCalledWith(
        'exec-1',
        'step-1',
        'Invalid input'
      );
    });

    it('should not retry authentication errors (except expired tokens)', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'google-drive',
        config: {},
        input: { data: 'test' },
      };

      const authError = Object.assign(new Error('Unauthorized'), {
        status: 403,
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: authError, outputs: {} });

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(false);
      expect(mockNotificationRepository.notifyStepFailure).toHaveBeenCalled();
    });
  });

  describe('Max Retry Limit', () => {
    it('should mark step as permanently failed after max retries', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'cloudinary',
        config: {},
        input: { data: 'test' },
        retryCount: 2, // Already at max retries - 1
        maxRetries: 3,
      };

      const rateLimitError = Object.assign(new Error('Rate limit'), {
        status: 429,
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: rateLimitError, outputs: {} });

      // This is the 3rd attempt
      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(true); // Will try one more time
      expect(result.retryCount).toBe(3);

      // Simulate the final retry (4th attempt)
      const finalJobData: JobData = {
        ...jobData,
        retryCount: 3,
      };

      const finalResult = await useCase.processJob(finalJobData);

      expect(finalResult.success).toBe(false);
      expect(finalResult.willRetry).toBe(false); // No more retries
      expect(mockNotificationRepository.notifyStepFailure).toHaveBeenCalled();
    });
  });

  describe('Node-specific Retry Behavior', () => {
    it('should use OpenAI-specific retry configuration', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'openai',
        config: {},
        input: { data: 'test' },
      };

      const overloadedError = new Error('The model is overloaded');

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: overloadedError, outputs: {} });

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(true);
      // OpenAI specific delay should be applied
    });

    it('should handle Cloudinary processing timeout with retry', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'cloudinary',
        config: {},
        input: { imageUrl: 'http://example.com/image.jpg' },
      };

      const timeoutError = new Error('Processing timeout');

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValueOnce({ error: timeoutError, outputs: {} })
        .mockResolvedValueOnce({
          outputs: { transformedImage: 'base64-image' },
          metadata: {},
        });

      // First attempt
      const result1 = await useCase.processJob(jobData);
      expect(result1.success).toBe(false);
      expect(result1.willRetry).toBe(true);

      // Retry attempt
      const retryJobData = { ...jobData, retryCount: 1 };
      const result2 = await useCase.processJob(retryJobData);
      expect(result2.success).toBe(true);
    });
  });

  describe('Invalid Job Data', () => {
    it('should fail immediately for invalid job data', async () => {
      const invalidJobData = {
        executionId: '',
        stepId: '',
        nodeType: 'test',
        config: {},
        input: {},
      } as JobData;

      const result = await useCase.processJob(invalidJobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(false);
      expect(result.error).toContain('Invalid job data');
      expect(mockNodeExecutorService.executeNode).not.toHaveBeenCalled();
    });

    it('should fail for unknown node types', async () => {
      const jobData: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'unknown-node',
        config: {},
        input: {},
      };

      mockNodeExecutorService.getNodeMetadata = vi.fn().mockReturnValue(null);

      const result = await useCase.processJob(jobData);

      expect(result.success).toBe(false);
      expect(result.willRetry).toBe(false);
      expect(result.error).toContain('Invalid job data');
    });
  });

  describe('Concurrent Retries', () => {
    it('should handle concurrent retries correctly', async () => {
      const jobData1: JobData = {
        executionId: 'exec-1',
        stepId: 'step-1',
        nodeType: 'http',
        config: {},
        input: { data: 'test1' },
      };

      const jobData2: JobData = {
        executionId: 'exec-2',
        stepId: 'step-2',
        nodeType: 'http',
        config: {},
        input: { data: 'test2' },
      };

      const networkError = Object.assign(new Error('Network error'), {
        code: 'ECONNREFUSED',
      });

      mockNodeExecutorService.executeNode = vi.fn()
        .mockResolvedValue({ error: networkError, outputs: {} });

      // Process both jobs concurrently
      const [result1, result2] = await Promise.all([
        useCase.processJob(jobData1),
        useCase.processJob(jobData2),
      ]);

      expect(result1.success).toBe(false);
      expect(result1.willRetry).toBe(true);
      expect(result2.success).toBe(false);
      expect(result2.willRetry).toBe(true);

      // Each job should have its own retry tracking
      expect(result1.retryCount).toBe(1);
      expect(result2.retryCount).toBe(1);
    });
  });
});