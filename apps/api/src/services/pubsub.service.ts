import { PubSub } from '@google-cloud/pubsub';
import type { IPubSubService, QueueMetrics, ImageProcessingJob } from './interfaces/pubsub.service';
import { logger } from '../utils/logger';
import { JobRepository } from '../repository/job.repository';
import type { IJobRepository } from '../repository/interfaces/job.repository';

export class PubSubService implements IPubSubService {
  private pubsub: PubSub;
  private projectId: string;
  private jobRepository: IJobRepository;

  constructor(jobRepository?: IJobRepository) {
    this.projectId = process.env['GCP_PROJECT_ID'] || '';
    this.pubsub = new PubSub({
      projectId: this.projectId,
    });
    this.jobRepository = jobRepository || new JobRepository();
  }

  async addJob<T>(
    queueName: string,
    jobName: string,
    data: T,
    opts?: {
      priority?: number;
      delay?: number;
      jobId?: string;
    },
  ): Promise<any> {
    try {
      const topicName = `${this.projectId}-${queueName}`;
      const topic = this.pubsub.topic(topicName);

      // Create job record in database
      const job = await this.jobRepository.create({
        workflowId: (data as any).workflowId || '',
        executionId: (data as any).executionId,
        userId: (data as any).userId || 'system',
        jobType: queueName,
        inputData: data as Record<string, any>,
        outputData: null,
        error: null,
        messageId: null,
        priority: opts?.priority || 0,
        attemptCount: 0,
        status: 'pending',
        startedAt: null,
        completedAt: null,
      });

      const jobId = job.id;

      const message = {
        jobId,
        jobName,
        data,
        priority: opts?.priority || 0,
        createdAt: new Date().toISOString(),
      };

      const messageBuffer = Buffer.from(JSON.stringify(message));
      const messageId = await topic.publishMessage({
        data: messageBuffer,
        attributes: {
          jobType: jobName,
          priority: String(opts?.priority || 0),
          jobId,
        },
      });

      // Update job with message ID
      await this.jobRepository.updateMessageId(jobId, messageId);

      logger.info('Job published to Pub/Sub', {
        messageId,
        jobId,
        queueName,
        jobName,
      });

      // Return a mock Job object for compatibility
      return {
        id: jobId,
        name: jobName,
        data,
        opts: opts || {},
        timestamp: Date.now(),
        attemptsMade: 0,
        processedOn: undefined,
        finishedOn: undefined,
        returnvalue: undefined,
        stacktrace: [],
        failedReason: undefined,
      };
    } catch (error) {
      logger.error('Failed to publish job to Pub/Sub', error as Record<string, unknown>);
      throw error;
    }
  }

  async getJob(_queueName: string, _jobId: string): Promise<any> {
    // Pub/Sub doesn't support direct job retrieval
    // Job status should be tracked in database
    logger.warn('Job retrieval not supported with Pub/Sub. Use database for job status.');
    return undefined;
  }

  getQueue(name: string): any {
    // Return a mock queue object for compatibility
    return {
      name,
      close: async () => {},
      disconnect: async () => {},
    };
  }

  async getQueueMetrics(queueName: string): Promise<QueueMetrics> {
    // For monitoring, use Cloud Monitoring metrics instead
    // Return default values for compatibility
    return {
      name: queueName,
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: false,
    };
  }

  async getAllQueueMetrics(): Promise<QueueMetrics[]> {
    // Return empty metrics for all known queues
    const queueNames = ['image-processing', 'webhook-delivery'];
    return Promise.all(queueNames.map((name) => this.getQueueMetrics(name)));
  }

  async closeQueues(): Promise<void> {
    await this.pubsub.close();
    logger.info('Pub/Sub client closed');
  }
}

// Helper function to transform ImageProcessingJob for Pub/Sub
export function transformImageProcessingJobForPubSub(job: ImageProcessingJob): {
  executionId: string;
  stepId: string;
  nodeId: string;
  nodeType: string;
  config: Record<string, unknown>;
  inputUrl?: string;
  metadata?: Record<string, unknown>;
} {
  return {
    executionId: job.executionId,
    stepId: job.stepId,
    nodeId: job.nodeId,
    nodeType: job.nodeType,
    config: job.config,
    inputUrl: job.input.imageUrl,
    // Note: Buffer data should be stored in Cloud Storage, not in Pub/Sub messages
    metadata: job.input.metadata || undefined,
  };
}
