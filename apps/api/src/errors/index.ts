export class AppError extends Error {
  public readonly isOperational: boolean;

  constructor(
    public override message: string,
    public statusCode: number,
    public code: string,
    public details?: any,
    isOperational = true,
  ) {
    super(message);
    this.name = 'AppError';
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      details: this.details,
      stack: this.stack,
    };
  }
}

// Client errors (4xx)
export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id ${id} not found` : `${resource} not found`;
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 409, 'CONFLICT', details);
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

// Processing errors (422)
export class ImageProcessingError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 422, 'IMAGE_PROCESSING_ERROR', details);
  }
}

export class WorkflowValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 422, 'WORKFLOW_VALIDATION_ERROR', details);
  }
}

// Server errors (5xx)
export class InternalServerError extends AppError {
  constructor(message = 'Internal server error', details?: any) {
    super(message, 500, 'INTERNAL_ERROR', details, false);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(service: string) {
    super(
      `${service} service is currently unavailable`,
      503,
      'SERVICE_UNAVAILABLE',
      { service },
      false,
    );
  }
}

// Helper functions
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function isOperationalError(error: unknown): boolean {
  if (isAppError(error)) {
    return error.isOperational;
  }
  return false;
}
