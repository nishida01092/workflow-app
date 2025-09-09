import { ImageRepository } from '../repository/image.repository';
import { NotificationRepository } from '../repository/notification.repository';
import { ImageProcessorService } from '../services/image-processor.service';
import { NodeExecutorService, type INodeExecutorService } from '../services/node-executor.service';
import { NodeInitializer } from '../services/node-initializer';
import { ImageProcessingUseCase } from '../usecase/image-processing.usecase';
import { WorkflowProcessingUseCase, type IWorkflowProcessingUseCase } from '../usecase/workflow-processing.usecase';
import { WebhookDeliveryUseCase } from '../usecase/webhook-delivery.usecase';
import { PubSubService } from '../services/pubsub.service';

import type { IImageRepository } from '../repository/interfaces/image.repository';
import type { INotificationRepository } from '../repository/interfaces/notification.repository';
import type { IImageProcessorService } from '../services/interfaces/image-processor.service';
import type { IMessageQueueService } from '../services/interfaces/message-queue.service';
import type { IImageProcessingUseCase } from '../usecase/interfaces/image-processing.usecase';
import type { IWebhookDeliveryUseCase } from '../usecase/interfaces/webhook-delivery.usecase';

export class Container {
  private static instance: Container;

  // Repository instances
  private imageRepository: IImageRepository;
  private notificationRepository: INotificationRepository;

  // Service instances
  private imageProcessorService: IImageProcessorService;
  private nodeExecutorService: INodeExecutorService;
  private messageQueueService: IMessageQueueService;

  // Use case instances
  private imageProcessingUseCase: IImageProcessingUseCase;
  private workflowProcessingUseCase: IWorkflowProcessingUseCase;
  private webhookDeliveryUseCase: IWebhookDeliveryUseCase;

  private constructor() {
    // Initialize node registry first
    NodeInitializer.initialize();

    // Initialize repositories
    this.imageRepository = new ImageRepository();
    this.notificationRepository = new NotificationRepository();

    // Initialize services
    this.imageProcessorService = new ImageProcessorService();
    this.nodeExecutorService = new NodeExecutorService();

    // Always use PubSub for message queue
    this.messageQueueService = new PubSubService(
      this.getWorkflowProcessingUseCase.bind(this),
      this.getWebhookDeliveryUseCase.bind(this),
    );

    // Initialize use cases (keeping old one for backward compatibility)
    this.imageProcessingUseCase = new ImageProcessingUseCase(
      this.imageRepository,
      this.notificationRepository,
      this.imageProcessorService,
    );

    // New workflow processing use case using node registry
    this.workflowProcessingUseCase = new WorkflowProcessingUseCase(
      this.imageRepository,
      this.notificationRepository,
      this.nodeExecutorService,
    );

    this.webhookDeliveryUseCase = new WebhookDeliveryUseCase();
  }

  static getInstance(): Container {
    if (!this.instance) {
      this.instance = new Container();
    }
    return this.instance;
  }

  // Repository getters
  getImageRepository(): IImageRepository {
    return this.imageRepository;
  }

  getNotificationRepository(): INotificationRepository {
    return this.notificationRepository;
  }

  // Service getters
  getImageProcessorService(): IImageProcessorService {
    return this.imageProcessorService;
  }

  getNodeExecutorService(): INodeExecutorService {
    return this.nodeExecutorService;
  }

  getMessageQueueService(): IMessageQueueService {
    return this.messageQueueService;
  }

  // Use case getters
  getImageProcessingUseCase(): IImageProcessingUseCase {
    return this.imageProcessingUseCase;
  }

  getWorkflowProcessingUseCase(): IWorkflowProcessingUseCase {
    return this.workflowProcessingUseCase;
  }

  getWebhookDeliveryUseCase(): IWebhookDeliveryUseCase {
    return this.webhookDeliveryUseCase;
  }

  // Lifecycle methods
  async initialize(): Promise<void> {
    // Initialize services that need setup
    await this.messageQueueService.start();
  }

  async shutdown(): Promise<void> {
    // Gracefully shutdown services
    await this.messageQueueService.stop();
  }
}
