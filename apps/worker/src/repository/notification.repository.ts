import axios from 'axios';
import type { INotificationRepository } from './interfaces/notification.repository';
import { env } from '../config/env';
import { logger } from '../services/logger';

export class NotificationRepository implements INotificationRepository {
  private readonly apiUrl: string;
  private readonly internalSecret: string;

  constructor() {
    this.apiUrl = env.API_URL || `http://localhost:${env.API_PORT}`;
    this.internalSecret = env.INTERNAL_API_SECRET;
  }

  async notifyStepCompletion(executionId: string, stepId: string, output: unknown): Promise<void> {
    try {
      await axios.post(
        `${this.apiUrl}/api/v1/internal/executions/${executionId}/steps/${stepId}/complete`,
        { output },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Secret': this.internalSecret,
          },
          timeout: 5000,
        },
      );

      logger.info('Step completion notified', {
        executionId,
        stepId,
      });
    } catch (error) {
      logger.error('Failed to notify API of step completion', {
        executionId,
        stepId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw new Error(
        `Failed to notify step completion: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async notifyStepFailure(executionId: string, stepId: string, error: string): Promise<void> {
    try {
      await axios.post(
        `${this.apiUrl}/api/v1/internal/executions/${executionId}/steps/${stepId}/fail`,
        { error },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Secret': this.internalSecret,
          },
          timeout: 5000,
        },
      );

      logger.info('Step failure notified', {
        executionId,
        stepId,
        error,
      });
    } catch (err) {
      logger.error('Failed to notify API of step failure', {
        executionId,
        stepId,
        error,
        notificationError: err instanceof Error ? err.message : 'Unknown error',
      });
      // Don't throw here - we already have a failure
    }
  }

  async notifyStepProgress(executionId: string, stepId: string, progress: number): Promise<void> {
    try {
      await axios.post(
        `${this.apiUrl}/api/v1/internal/executions/${executionId}/steps/${stepId}/progress`,
        { progress },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Secret': this.internalSecret,
          },
          timeout: 5000,
        },
      );

      logger.debug('Step progress notified', {
        executionId,
        stepId,
        progress,
      });
    } catch (error) {
      // Progress notification failures are not critical
      logger.warn('Failed to notify API of step progress', {
        executionId,
        stepId,
        progress,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}
