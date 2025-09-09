import type { JobData, JobResult } from '../entity/job';
import type { IImageRepository } from '../repository/interfaces/image.repository';
import type { INotificationRepository } from '../repository/interfaces/notification.repository';
import type { INodeExecutorService } from '../services/node-executor.service';
import type { NodeContext, NodeInput } from '@workflow-app/node-core';
import { logger } from '../services/logger';
import { RetryManager } from '../services/retry-manager';
import { ErrorClassifier } from '../services/error-classifier';
import { PubSub } from '@google-cloud/pubsub';
import { env } from '../config/env';

export interface IWorkflowProcessingUseCase {
  processJob(jobData: JobData): Promise<JobResult>;
  handleJobFailure(jobData: JobData, error: Error): Promise<void>;
}

export class WorkflowProcessingUseCase implements IWorkflowProcessingUseCase {
  private readonly retryManager: RetryManager;
  private readonly errorClassifier: ErrorClassifier;
  private pubsub: PubSub | null = null;

  constructor(
    private readonly imageRepository: IImageRepository,
    private readonly notificationRepository: INotificationRepository,
    private readonly nodeExecutorService: INodeExecutorService,
  ) {
    this.retryManager = new RetryManager();
    this.errorClassifier = new ErrorClassifier();
    // Only initialize PubSub if project ID is available (not in test environment)
    if (env.GCP_PROJECT_ID && env.NODE_ENV !== 'test') {
      this.pubsub = new PubSub({ projectId: env.GCP_PROJECT_ID });
    }
  }

  async processJob(jobData: JobData): Promise<JobResult> {
    const { executionId, stepId, nodeType, config, input, retryCount = 0, maxRetries = 3 } = jobData;

    logger.info('Processing workflow job', {
      executionId,
      stepId,
      nodeType,
      retryCount,
      maxRetries,
    });

    try {
      // Validate job data
      if (!this.validateJobData(jobData)) {
        throw new Error('Invalid job data');
      }

      // Prepare node context
      const context: NodeContext = {
        workflowId: executionId,
        executionId: executionId,
        nodeId: stepId,
        logger: {
          info: (message: string, data?: any) => logger.info(message, data),
          error: (message: string, data?: any) => logger.error(message, data),
          debug: (message: string, data?: any) => logger.debug(message, data),
          warn: (message: string, data?: any) => logger.warn(message, data),
        },
        storage: {
          get: async (_key: string) => {
            // TODO: Implement storage
            return null;
          },
          set: async (_key: string, _value: any) => {
            // TODO: Implement storage
          },
          delete: async (_key: string) => {
            // TODO: Implement storage
          },
        },
      };

      // Prepare node inputs
      const nodeInputs: NodeInput = {
        inputs: await this.prepareInputs(input),
        config: config || {},
      };

      // Execute the node
      const result = await this.nodeExecutorService.executeNode(nodeType, nodeInputs, context);

      if (!result.error) {
        // Reset retry count on success
        await this.updateStepRetryInfo(stepId, {
          retryCount: 0,
          lastError: null,
          nextRetryAt: null,
          status: 'completed',
        });

        // Notify API of completion
        await this.notificationRepository.notifyStepCompletion(executionId, stepId, {
          outputs: result.outputs,
          metadata: result.metadata,
        });

        logger.info('Workflow processing completed successfully', {
          executionId,
          stepId,
          outputCount: Object.keys(result.outputs).length,
        });

        return {
          success: true,
          output: {
            outputs: Object.values(result.outputs),
            metadata: result.metadata,
          },
        };
      } else {
        throw result.error;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const classification = this.errorClassifier.classify(error, nodeType);

      logger.error('Workflow processing failed', {
        executionId,
        stepId,
        error: errorMessage,
        isRetryable: classification.isRetryable,
        category: classification.category,
        retryCount,
      });

      // Check if we should retry
      if (classification.isRetryable && retryCount < maxRetries) {
        const delay = this.retryManager.calculateDelay(retryCount + 1);
        const nextRetryAt = new Date(Date.now() + delay);

        // Update step status for retry
        await this.updateStepRetryInfo(stepId, {
          retryCount: retryCount + 1,
          lastError: errorMessage,
          nextRetryAt,
          status: 'retrying',
        });

        // Record retry attempt
        await this.recordRetryAttempt(stepId, retryCount + 1, error, classification.category, delay);

        // Schedule retry job
        await this.scheduleRetryJob(jobData, delay);

        logger.info('Scheduling retry for failed job', {
          executionId,
          stepId,
          retryCount: retryCount + 1,
          delay,
          nextRetryAt,
        });

        return {
          success: false,
          error: errorMessage,
          willRetry: true,
          nextRetryAt,
          retryCount: retryCount + 1,
        };
      } else {
        // No retry - permanent failure
        await this.handleJobFailure(jobData, error as Error);
        return {
          success: false,
          error: errorMessage,
          willRetry: false,
        };
      }
    }
  }

  private async prepareInputs(input: JobData['input']): Promise<any[]> {
    const inputs: any[] = [];

    // Handle image inputs
    if (input.imageUrl) {
      logger.debug('Downloading image from URL', { url: input.imageUrl });
      const imageBuffer = await this.imageRepository.downloadImage(input.imageUrl);
      inputs.push({
        type: 'image',
        data: imageBuffer,
        metadata: { source: 'url', url: input.imageUrl },
      });
    } else if (input.imageBuffer) {
      logger.debug('Using provided image buffer');
      const imageBuffer = Buffer.from(input.imageBuffer, 'base64');
      inputs.push({
        type: 'image',
        data: imageBuffer,
        metadata: { source: 'buffer' },
      });
    }

    // Handle other input types (can be extended)
    if (input.data) {
      inputs.push(input.data);
    }

    return inputs;
  }

  async handleJobFailure(jobData: JobData, error: Error): Promise<void> {
    const { executionId, stepId, retryCount = 0 } = jobData;
    const errorMessage = error.message || 'Unknown error';

    logger.error('Handling job failure - permanent', {
      executionId,
      stepId,
      error: errorMessage,
      totalAttempts: retryCount + 1,
    });

    // Update step as permanently failed
    await this.updateStepRetryInfo(stepId, {
      retryCount,
      lastError: errorMessage,
      nextRetryAt: null,
      status: 'failed',
    });

    // Notify API of failure
    await this.notificationRepository.notifyStepFailure(executionId, stepId, errorMessage);
  }

  private async scheduleRetryJob(jobData: JobData, delayMs: number): Promise<void> {
    // Skip scheduling in test environment or if PubSub not available
    if (!this.pubsub) {
      logger.info('Skipping retry job scheduling (PubSub not available)', {
        executionId: jobData.executionId,
        stepId: jobData.stepId,
        delayMs,
      });
      return;
    }

    const topicName = `${env.GCP_PROJECT_ID || 'workflow-app'}-image-processing`;
    const topic = this.pubsub.topic(topicName);

    const retryJobData = {
      ...jobData,
      retryCount: (jobData.retryCount || 0) + 1,
      lastAttemptAt: new Date().toISOString(),
    };

    // Publish message with delay
    const messageBuffer = Buffer.from(JSON.stringify(retryJobData));
    const deliverTime = new Date(Date.now() + delayMs);

    await topic.publishMessage({
      data: messageBuffer,
      attributes: {
        deliverTime: deliverTime.toISOString(),
        retryCount: String(retryJobData.retryCount),
        nodeType: jobData.nodeType,
      },
    });

    logger.info('Retry job scheduled', {
      executionId: jobData.executionId,
      stepId: jobData.stepId,
      deliverTime,
      delayMs,
    });
  }

  private async updateStepRetryInfo(
    stepId: string,
    info: {
      retryCount: number;
      lastError: string | null;
      nextRetryAt: Date | null;
      status: string;
    }
  ): Promise<void> {
    // This would update the database via API
    // For now, we'll just log it
    logger.info('Updating step retry info', {
      stepId,
      ...info,
    });

    // TODO: Implement actual database update via notification repository
    // await this.notificationRepository.updateStepRetryInfo(stepId, info);
  }

  private async recordRetryAttempt(
    stepId: string,
    attemptNumber: number,
    error: unknown,
    category: string,
    delayMs: number
  ): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    logger.info('Recording retry attempt', {
      stepId,
      attemptNumber,
      category,
      delayMs,
      errorMessage,
    });

    // TODO: Implement actual database insert via notification repository
    // await this.notificationRepository.recordRetryAttempt({
    //   stepId,
    //   attemptNumber,
    //   errorMessage,
    //   errorType: error instanceof Error ? error.name : 'Unknown',
    //   errorCategory: category,
    //   delayMs,
    // });
  }

  validateJobData(jobData: JobData): boolean {
    if (!jobData.executionId || !jobData.stepId) {
      logger.error('Missing required job identifiers', {
        hasExecutionId: !!jobData.executionId,
        hasStepId: !!jobData.stepId,
      });
      return false;
    }

    if (!jobData.nodeType) {
      logger.error('Missing node type');
      return false;
    }

    // Check if node type is supported
    const nodeMetadata = this.nodeExecutorService.getNodeMetadata(jobData.nodeType);
    if (!nodeMetadata) {
      logger.error('Unknown node type', { nodeType: jobData.nodeType });
      return false;
    }

    return true;
  }
}