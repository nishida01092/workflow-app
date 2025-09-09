import { Message, PubSub } from '@google-cloud/pubsub';
import type { IMessageQueueService } from './interfaces/message-queue.service';
import type { IWorkflowProcessingUseCase } from '../usecase/workflow-processing.usecase';
import type { IWebhookDeliveryUseCase } from '../usecase/interfaces/webhook-delivery.usecase';
import type { JobData, JobResult } from '../entity/job';
import type { WebhookPayload } from '../usecase/interfaces/webhook-delivery.usecase';
import { env } from '../config/env';
import { logger } from './logger';

export class PubSubService implements IMessageQueueService {
  private pubsub: PubSub;
  private projectId: string;
  private subscriptions: Map<string, any> = new Map();

  constructor(
    private readonly getWorkflowProcessingUseCase: () => IWorkflowProcessingUseCase,
    private readonly getWebhookDeliveryUseCase: () => IWebhookDeliveryUseCase,
  ) {
    this.projectId = env.GCP_PROJECT_ID || '';
    this.pubsub = new PubSub({
      projectId: this.projectId,
    });
  }

  async subscribeToJobs(_handler: (job: JobData) => Promise<JobResult>): Promise<void> {
    // Handler is managed internally by Pub/Sub subscriptions
  }

  async acknowledgeJob(jobId: string): Promise<void> {
    logger.debug('Job acknowledged', { jobId });
    // Acknowledgment is handled per message in the message handlers
  }

  async rejectJob(jobId: string, error: Error): Promise<void> {
    logger.error('Job rejected', { jobId, error: error.message });
    // Rejection is handled per message in the message handlers
  }

  async start(): Promise<void> {
    logger.info('Starting Pub/Sub workers...');

    // Start image processing subscription
    await this.startImageProcessingSubscription();

    // Start webhook delivery subscription
    await this.startWebhookDeliverySubscription();

    logger.info('Pub/Sub workers started successfully');
  }

  private async startImageProcessingSubscription(): Promise<void> {
    const subscriptionName = `${this.projectId}-image-processing-worker`;
    const subscription = this.pubsub.subscription(subscriptionName);

    // Configure flow control and retry policy
    subscription.setOptions({
      flowControl: {
        maxMessages: env.WORKER_CONCURRENCY,
        allowExcessMessages: false,
      },
      ackDeadline: 600, // 10 minutes for processing (including retries)
    });

    subscription.on('message', async (message: Message) => {
      await this.handleImageProcessingMessage(message);
    });

    subscription.on('error', (error: Error) => {
      logger.error('Pub/Sub subscription error (image-processing)', {
        error: error.message,
        subscription: subscriptionName,
      });
    });

    this.subscriptions.set('image-processing', subscription);
    logger.info('Image processing subscription started', {
      subscription: subscriptionName,
    });
  }

  private async handleImageProcessingMessage(message: Message): Promise<void> {
    const startTime = Date.now();

    try {
      const data = JSON.parse(message.data.toString());
      const workflowProcessingUseCase = this.getWorkflowProcessingUseCase();

      // Check if this is a delayed retry message
      const deliverTime = message.attributes?.['deliverTime'];
      if (deliverTime) {
        const scheduledTime = new Date(deliverTime).getTime();
        const now = Date.now();
        if (scheduledTime > now) {
          // Message delivered too early, nack it to retry later
          const delayMs = scheduledTime - now;
          logger.info('Message delivered too early, delaying', {
            messageId: message.id,
            deliverTime,
            delayMs,
          });
          setTimeout(() => message.nack(), Math.min(delayMs, 60000));
          return;
        }
      }

      const jobData: JobData = {
        executionId: data.executionId,
        stepId: data.stepId,
        nodeType: data.nodeType,
        config: data.config,
        input: data.input,
        userId: data.userId,
        retryCount: data.retryCount || 0,
        maxRetries: data.maxRetries || 3,
        originalError: data.originalError,
        lastAttemptAt: data.lastAttemptAt,
      };

      logger.info('Processing image job from Pub/Sub', {
        messageId: message.id,
        executionId: jobData.executionId,
        stepId: jobData.stepId,
        retryCount: jobData.retryCount,
        attributes: message.attributes,
      });

      const result = await workflowProcessingUseCase.processJob(jobData);

      if (result.success) {
        // Acknowledge the message
        message.ack();

        const duration = Date.now() - startTime;
        logger.info('Image processing job completed successfully', {
          messageId: message.id,
          duration,
          executionId: jobData.executionId,
        });
      } else if (result.willRetry) {
        // Job will be retried, acknowledge this message
        // (new retry message has been scheduled)
        message.ack();
        logger.info('Job scheduled for retry, acknowledging current message', {
          messageId: message.id,
          executionId: jobData.executionId,
          nextRetryAt: result.nextRetryAt,
        });
      } else {
        // Permanent failure
        throw new Error(result.error || 'Processing failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      logger.error('Image processing job failed', {
        error: errorMessage,
        messageId: message.id,
        data: message.data.toString(),
      });

      // Acknowledge the message if it's a permanent failure
      // Otherwise nack to use Pub/Sub's built-in retry
      const data = JSON.parse(message.data.toString());
      if (data.retryCount >= (data.maxRetries || 3)) {
        // Max retries reached, acknowledge to prevent further retries
        message.ack();
        logger.error('Max retries reached, acknowledging message', {
          messageId: message.id,
          retryCount: data.retryCount,
        });
      } else {
        // Nack the message to trigger Pub/Sub retry
        message.nack();
      }
    }
  }

  private async startWebhookDeliverySubscription(): Promise<void> {
    const subscriptionName = `${this.projectId}-webhook-delivery-worker`;
    const subscription = this.pubsub.subscription(subscriptionName);

    // Configure flow control
    subscription.setOptions({
      flowControl: {
        maxMessages: env.WORKER_CONCURRENCY * 2,
        allowExcessMessages: false,
      },
      ackDeadline: 30, // 30 seconds to process
    });

    subscription.on('message', async (message: Message) => {
      await this.handleWebhookDeliveryMessage(message);
    });

    subscription.on('error', (error: Error) => {
      logger.error('Pub/Sub subscription error (webhook-delivery)', {
        error: error.message,
        subscription: subscriptionName,
      });
    });

    this.subscriptions.set('webhook-delivery', subscription);
    logger.info('Webhook delivery subscription started', {
      subscription: subscriptionName,
    });
  }

  private async handleWebhookDeliveryMessage(message: Message): Promise<void> {
    const startTime = Date.now();

    try {
      const data = JSON.parse(message.data.toString());
      const webhookDeliveryUseCase = this.getWebhookDeliveryUseCase();

      const payload: WebhookPayload = data;

      logger.info('Processing webhook job from Pub/Sub', {
        messageId: message.id,
        url: payload.url,
        method: payload.method,
      });

      const result = await webhookDeliveryUseCase.deliverWebhook(payload);

      if (result.success) {
        // Acknowledge the message
        message.ack();

        const duration = Date.now() - startTime;
        logger.info('Webhook delivery job completed successfully', {
          messageId: message.id,
          duration,
          url: payload.url,
        });
      } else {
        throw new Error(result.error || 'Webhook delivery failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      logger.error('Webhook delivery job failed', {
        error: errorMessage,
        messageId: message.id,
      });

      // Nack the message to trigger retry
      message.nack();
    }
  }

  async stop(): Promise<void> {
    logger.info('Stopping Pub/Sub workers...');

    for (const [name, subscription] of this.subscriptions) {
      await subscription.close();
      logger.info(`Closed subscription: ${name}`);
    }

    await this.pubsub.close();
    logger.info('Pub/Sub workers stopped');
  }
}
