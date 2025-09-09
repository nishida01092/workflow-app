import type { IImageProcessingUseCase } from './interfaces/image-processing.usecase';
import type { JobData, JobResult } from '../entity/job';
import type { IImageRepository } from '../repository/interfaces/image.repository';
import type { INotificationRepository } from '../repository/interfaces/notification.repository';
import type { IImageProcessorService } from '../services/interfaces/image-processor.service';
import { logger } from '../services/logger';

export class ImageProcessingUseCase implements IImageProcessingUseCase {
  constructor(
    private readonly imageRepository: IImageRepository,
    private readonly notificationRepository: INotificationRepository,
    private readonly imageProcessorService: IImageProcessorService,
  ) {}

  async processJob(jobData: JobData): Promise<JobResult> {
    const { executionId, stepId, nodeType, config, input } = jobData;

    logger.info('Processing image job', {
      executionId,
      stepId,
      nodeType,
    });

    try {
      // Validate job data
      if (!this.validateJobData(jobData)) {
        throw new Error('Invalid job data');
      }

      // Get image buffer
      let imageBuffer: Buffer;

      if (input.imageUrl) {
        logger.debug('Downloading image from URL', { url: input.imageUrl });
        imageBuffer = await this.imageRepository.downloadImage(input.imageUrl);
      } else if (input.imageBuffer) {
        logger.debug('Using provided image buffer');
        imageBuffer = Buffer.from(input.imageBuffer, 'base64');
      } else {
        throw new Error('No image input provided');
      }

      // Process the image
      const result = await this.imageProcessorService.processImage(imageBuffer, nodeType, config);

      // Notify API of completion
      await this.notificationRepository.notifyStepCompletion(executionId, stepId, {
        imageBuffer: result.buffer.toString('base64'),
        metadata: result.metadata,
      });

      logger.info('Image processing completed successfully', {
        executionId,
        stepId,
        outputSize: result.buffer.length,
      });

      return {
        success: true,
        output: {
          imageBuffer: result.buffer,
          metadata: result.metadata,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      logger.error('Image processing failed', {
        executionId,
        stepId,
        error: errorMessage,
      });

      await this.handleJobFailure(jobData, error as Error);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleJobFailure(jobData: JobData, error: Error): Promise<void> {
    const { executionId, stepId } = jobData;
    const errorMessage = error.message || 'Unknown error';

    logger.error('Handling job failure', {
      executionId,
      stepId,
      error: errorMessage,
    });

    // Notify API of failure
    await this.notificationRepository.notifyStepFailure(executionId, stepId, errorMessage);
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

    if (!jobData.input || (!jobData.input.imageUrl && !jobData.input.imageBuffer)) {
      logger.error('No image input provided');
      return false;
    }

    return true;
  }
}
