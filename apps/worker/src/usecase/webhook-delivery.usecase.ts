import axios, { AxiosError } from 'axios';
import type {
  IWebhookDeliveryUseCase,
  WebhookPayload,
  WebhookResult,
} from './interfaces/webhook-delivery.usecase';
import { logger } from '../services/logger';

export class WebhookDeliveryUseCase implements IWebhookDeliveryUseCase {
  private readonly defaultTimeout = 10000; // 10 seconds
  private readonly defaultMaxRetries = 3;
  private readonly defaultRetryDelay = 1000; // 1 second

  async deliverWebhook(payload: WebhookPayload): Promise<WebhookResult> {
    if (!this.validateWebhookPayload(payload)) {
      return {
        success: false,
        error: 'Invalid webhook payload',
      };
    }

    const {
      url,
      method,
      headers = {},
      body,
      timeout = this.defaultTimeout,
      retryConfig = {
        maxRetries: this.defaultMaxRetries,
        retryDelay: this.defaultRetryDelay,
      },
    } = payload;

    let lastError: Error | undefined;
    let attempt = 0;

    while (attempt <= retryConfig.maxRetries) {
      try {
        logger.info('Attempting webhook delivery', {
          url,
          method,
          attempt,
          maxRetries: retryConfig.maxRetries,
        });

        const response = await axios({
          url,
          method,
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'workflow-app-webhook/1.0',
            ...headers,
          },
          data: body,
          timeout,
          validateStatus: (status) => status < 500, // Don't throw on 4xx errors
        });

        if (response.status >= 200 && response.status < 300) {
          logger.info('Webhook delivered successfully', {
            url,
            statusCode: response.status,
            attempt,
          });

          return {
            success: true,
            statusCode: response.status,
            response: response.data,
          };
        }

        // 4xx errors - don't retry
        if (response.status >= 400 && response.status < 500) {
          logger.warn('Webhook delivery failed with client error', {
            url,
            statusCode: response.status,
            response: response.data,
          });

          return {
            success: false,
            statusCode: response.status,
            error: `Client error: ${response.status} ${response.statusText}`,
            response: response.data,
          };
        }

        // Shouldn't reach here due to validateStatus, but handle anyway
        throw new Error(`Unexpected status code: ${response.status}`);
      } catch (error) {
        lastError = error as Error;

        if (error instanceof AxiosError) {
          logger.error('Webhook delivery failed', {
            url,
            attempt,
            error: error.message,
            code: error.code,
            response: error.response?.data,
          });

          // Network errors or timeouts - retry
          if (
            error.code === 'ECONNREFUSED' ||
            error.code === 'ETIMEDOUT' ||
            error.code === 'ENOTFOUND'
          ) {
            attempt++;
            if (attempt <= retryConfig.maxRetries) {
              await this.delay(retryConfig.retryDelay * attempt); // Exponential backoff
              continue;
            }
          }
        } else {
          logger.error('Unexpected error during webhook delivery', {
            url,
            attempt,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }

        attempt++;
        if (attempt <= retryConfig.maxRetries) {
          await this.delay(retryConfig.retryDelay * attempt);
          continue;
        }
      }
    }

    // All retries exhausted
    const errorMessage = lastError instanceof Error ? lastError.message : 'Unknown error';
    logger.error('Webhook delivery failed after all retries', {
      url,
      attempts: attempt,
      error: errorMessage,
    });

    return {
      success: false,
      error: `Failed after ${attempt} attempts: ${errorMessage}`,
    };
  }

  validateWebhookPayload(payload: WebhookPayload): boolean {
    if (!payload.url) {
      logger.error('Webhook URL is required');
      return false;
    }

    try {
      new URL(payload.url);
    } catch {
      logger.error('Invalid webhook URL', { url: payload.url });
      return false;
    }

    const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
    if (!validMethods.includes(payload.method)) {
      logger.error('Invalid HTTP method', { method: payload.method });
      return false;
    }

    if (payload.timeout && payload.timeout <= 0) {
      logger.error('Invalid timeout value', { timeout: payload.timeout });
      return false;
    }

    return true;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
