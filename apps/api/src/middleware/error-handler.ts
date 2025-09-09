import { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { isAppError } from '@/errors';
import { createLogger } from '@/services/logger';
import { env } from '@/config/env';

interface ErrorResponse {
  error: {
    message: string;
    code: string;
    details?: any;
    requestId?: string;
    timestamp: string;
  };
}

export async function errorHandler(c: Context, next: Next): Promise<Response | void> {
  const requestId = c.get('requestId') || 'unknown';
  const logger = createLogger({
    middleware: 'error-handler',
    requestId,
    path: c.req.path,
    method: c.req.method,
  });

  try {
    await next();
  } catch (error) {
    const timestamp = new Date().toISOString();

    // Handle known application errors
    if (isAppError(error)) {
      logger[error.statusCode >= 500 ? 'error' : 'warn'](
        {
          err: error,
          code: error.code,
          statusCode: error.statusCode,
          details: error.details,
          isOperational: error.isOperational,
        },
        'Application error occurred',
      );

      const response: ErrorResponse = {
        error: {
          message: error.message,
          code: error.code,
          details: env.NODE_ENV === 'production' ? undefined : error.details,
          requestId,
          timestamp,
        },
      };

      return c.json(response, error.statusCode as any);
    }

    // Handle Hono HTTP exceptions
    if (error instanceof HTTPException) {
      logger.warn(
        {
          err: error,
          status: error.status,
        },
        'HTTP exception occurred',
      );

      const response: ErrorResponse = {
        error: {
          message: error.message,
          code: 'HTTP_EXCEPTION',
          requestId,
          timestamp,
        },
      };

      return c.json(response, error.status);
    }

    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
      logger.warn(
        {
          err: error,
          issues: error.issues,
        },
        'Validation error occurred',
      );

      const response: ErrorResponse = {
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: error.flatten(),
          requestId,
          timestamp,
        },
      };

      return c.json(response, 400);
    }

    // Handle unexpected errors
    logger.error(
      {
        err: error,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Unexpected error occurred',
    );

    // In production, don't expose internal error details
    const message =
      env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : error instanceof Error
          ? error.message
          : 'Unknown error';

    const response: ErrorResponse = {
      error: {
        message,
        code: 'INTERNAL_ERROR',
        requestId,
        timestamp,
      },
    };

    return c.json(response, 500);
  }
}

// Error notification for critical errors (optional)
export async function notifyCriticalError(error: Error, context: any) {
  const logger = createLogger({ service: 'error-notifier' });

  try {
    // Log critical error with full context
    logger.fatal(
      {
        err: error,
        context,
      },
      'Critical error occurred',
    );

    // Future: Send to external monitoring service
    // await sendToSentry(error, context);
    // await sendWebhookNotification(error, context);
  } catch (notificationError) {
    logger.error(
      {
        err: notificationError,
        originalError: error,
      },
      'Failed to send error notification',
    );
  }
}
