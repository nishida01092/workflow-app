// Error types
export const ErrorType = {
  NETWORK: 'NETWORK',
  VALIDATION: 'VALIDATION',
  AUTHENTICATION: 'AUTHENTICATION',
  AUTHORIZATION: 'AUTHORIZATION',
  NOT_FOUND: 'NOT_FOUND',
  SERVER: 'SERVER',
  UNKNOWN: 'UNKNOWN',
} as const;

export type ErrorType = (typeof ErrorType)[keyof typeof ErrorType];

// Simple toast implementation
const toast = {
  error: (message: string, options?: any) => {
    console.error('[Toast Error]:', message, options);
  },
  success: (message: string, options?: any) => {
    console.log('[Toast Success]:', message, options);
  },
};

export interface ApiError {
  name: string;
  type: ErrorType;
  message: string;
  details?: Record<string, any>;
  statusCode?: number;
  timestamp: string;
}

// Error class for API errors
export class ApiErrorClass extends Error {
  type: ErrorType;
  details?: Record<string, any>;
  statusCode?: number;

  constructor(
    message: string,
    type: ErrorType,
    statusCode?: number,
    details?: Record<string, any>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.type = type;
    this.statusCode = statusCode;
    this.details = details;
  }
}

// Parse API error responses
export function parseApiError(error: any): ApiError {
  // Network errors
  if (error.code === 'ECONNABORTED' || error.code === 'NETWORK_ERROR' || !navigator.onLine) {
    return {
      name: 'ApiError',
      type: ErrorType.NETWORK,
      message: 'Network connection error. Please check your internet connection.',
      timestamp: new Date().toISOString(),
    };
  }

  // HTTP errors
  if (error.response) {
    const { status, data } = error.response;

    switch (status) {
      case 400:
        return {
          name: 'ApiError',
          type: ErrorType.VALIDATION,
          message: data.message || 'Invalid request data',
          details: data.errors,
          statusCode: status,
          timestamp: new Date().toISOString(),
        };

      case 401:
        return {
          name: 'ApiError',
          type: ErrorType.AUTHENTICATION,
          message: 'Please log in to continue',
          statusCode: status,
          timestamp: new Date().toISOString(),
        };

      case 403:
        return {
          name: 'ApiError',
          type: ErrorType.AUTHORIZATION,
          message: 'You do not have permission to perform this action',
          statusCode: status,
          timestamp: new Date().toISOString(),
        };

      case 404:
        return {
          name: 'ApiError',
          type: ErrorType.NOT_FOUND,
          message: data.message || 'Resource not found',
          statusCode: status,
          timestamp: new Date().toISOString(),
        };

      case 500:
      case 502:
      case 503:
      case 504:
        return {
          name: 'ApiError',
          type: ErrorType.SERVER,
          message: 'Server error. Please try again later.',
          statusCode: status,
          timestamp: new Date().toISOString(),
        };

      default:
        return {
          name: 'ApiError',
          type: ErrorType.UNKNOWN,
          message: data.message || `Request failed with status ${status}`,
          statusCode: status,
          timestamp: new Date().toISOString(),
        };
    }
  }

  // Unknown errors
  return {
    name: 'ApiError',
    type: ErrorType.UNKNOWN,
    message: error.message || 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
  };
}

// Show error toast with appropriate styling
export function showErrorToast(error: ApiError) {
  const icons = {
    [ErrorType.NETWORK]: '🌐',
    [ErrorType.VALIDATION]: '⚠️',
    [ErrorType.AUTHENTICATION]: '🔒',
    [ErrorType.AUTHORIZATION]: '🚫',
    [ErrorType.NOT_FOUND]: '🔍',
    [ErrorType.SERVER]: '🔥',
    [ErrorType.UNKNOWN]: '❌',
  };

  toast.error(error.message, {
    icon: icons[error.type],
    duration: 5000,
    position: 'top-right',
    style: {
      borderRadius: '8px',
      background: '#333',
      color: '#fff',
    },
  });
}

// Retry logic for failed requests
export async function retryRequest<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    delay?: number;
    backoff?: boolean;
    shouldRetry?: (error: any) => boolean;
  } = {},
): Promise<T> {
  const {
    maxRetries = 3,
    delay = 1000,
    backoff = true,
    shouldRetry = (error) => {
      const apiError = parseApiError(error);
      return apiError.type === ErrorType.NETWORK || apiError.type === ErrorType.SERVER;
    },
  } = options;

  let lastError: any;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (i < maxRetries - 1 && shouldRetry(error)) {
        const waitTime = backoff ? delay * Math.pow(2, i) : delay;
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      } else {
        break;
      }
    }
  }

  throw lastError;
}

// Error recovery strategies
export const ErrorRecovery = {
  // Save form data to local storage
  saveFormData(key: string, data: any) {
    try {
      localStorage.setItem(
        `error-recovery-${key}`,
        JSON.stringify({
          data,
          timestamp: new Date().toISOString(),
        }),
      );
    } catch (e) {
      console.error('Failed to save recovery data:', e);
    }
  },

  // Retrieve saved form data
  getFormData(key: string) {
    try {
      const saved = localStorage.getItem(`error-recovery-${key}`);
      if (saved) {
        const { data, timestamp } = JSON.parse(saved);
        // Only return data if it's less than 24 hours old
        if (new Date().getTime() - new Date(timestamp).getTime() < 24 * 60 * 60 * 1000) {
          return data;
        }
      }
    } catch (e) {
      console.error('Failed to retrieve recovery data:', e);
    }
    return null;
  },

  // Clear saved form data
  clearFormData(key: string) {
    try {
      localStorage.removeItem(`error-recovery-${key}`);
    } catch (e) {
      console.error('Failed to clear recovery data:', e);
    }
  },
};

// Global error handler for unhandled promises
export function setupGlobalErrorHandlers() {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);

    const error = parseApiError(event.reason);
    showErrorToast(error);

    // Prevent default browser behavior
    event.preventDefault();
  });

  // Handle global errors
  window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);

    // Don't show toast for script loading errors
    if (event.error?.name !== 'ChunkLoadError') {
      showErrorToast({
        name: 'ApiError',
        type: ErrorType.UNKNOWN,
        message: 'An unexpected error occurred. Please refresh the page.',
        timestamp: new Date().toISOString(),
      });
    }
  });
}

// Error logging utility
export function logError(error: Error | ApiError, context?: Record<string, any>) {
  const errorData = {
    message: error.message,
    type: 'type' in error ? error.type : ErrorType.UNKNOWN,
    stack: error instanceof Error ? error.stack : undefined,
    context,
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    url: window.location.href,
  };

  // Log to console in development
  if (process.env.NODE_ENV === 'development') {
    console.error('Error logged:', errorData);
  }

  // Send to monitoring service in production
  if (process.env.NODE_ENV === 'production' && window.Sentry) {
    window.Sentry.captureException(error, {
      extra: errorData,
    });
  }

  // Could also send to custom error tracking endpoint
  // fetch('/api/errors', { method: 'POST', body: JSON.stringify(errorData) });
}
