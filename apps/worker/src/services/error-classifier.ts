/**
 * Error classification service for determining retry behavior
 */

export type ErrorCategory = 'network' | 'rate_limit' | 'auth' | 'validation' | 'server' | 'unknown';

export interface ErrorClassification {
  isRetryable: boolean;
  category: ErrorCategory;
  suggestedDelay?: number; // milliseconds
}

export interface ErrorClassifierOptions {
  defaultDelay?: number;
}

export class ErrorClassifier {
  private readonly defaultDelay: number;

  constructor(options: ErrorClassifierOptions = {}) {
    this.defaultDelay = options.defaultDelay || 1000;
  }

  /**
   * Classify an error to determine if it's retryable and what type it is
   */
  classify(error: unknown, nodeType: string): ErrorClassification {
    // Extract error information
    const errorMessage = this.getErrorMessage(error);
    const statusCode = this.getStatusCode(error);

    // First check node-specific classifications as they have priority
    const nodeSpecificClass = this.classifyByNodeType(error, errorMessage, nodeType);
    if (nodeSpecificClass) {
      return nodeSpecificClass;
    }

    // Check for rate limiting
    if (statusCode === 429 || this.isRateLimitError(errorMessage)) {
      const retryAfter = this.extractRetryAfter(error);
      return {
        isRetryable: true,
        category: 'rate_limit',
        suggestedDelay: retryAfter || 60000, // Default to 60 seconds
      };
    }

    // Check for server errors
    if (statusCode !== undefined && statusCode >= 500 && statusCode < 600) {
      return {
        isRetryable: true,
        category: 'server',
        suggestedDelay: this.defaultDelay,
      };
    }

    // Check for network errors
    if (this.isNetworkError(error, errorMessage)) {
      return {
        isRetryable: true,
        category: 'network',
        suggestedDelay: this.defaultDelay,
      };
    }

    // Check for authentication errors
    if (statusCode === 401 || statusCode === 403) {
      // Special case: expired tokens might be retryable
      if (this.isExpiredTokenError(errorMessage)) {
        return {
          isRetryable: true,
          category: 'auth',
          suggestedDelay: 0, // Retry immediately after token refresh
        };
      }
      return {
        isRetryable: false,
        category: 'auth',
      };
    }

    // Check for validation errors
    if (statusCode === 400 || statusCode === 422) {
      return {
        isRetryable: false,
        category: 'validation',
      };
    }

    // Default classification
    return {
      isRetryable: false,
      category: 'unknown',
    };
  }

  /**
   * Extract error message from various error types
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return err.message || err.error || err.description || JSON.stringify(error);
    }
    return String(error);
  }

  /**
   * Extract HTTP status code from error
   */
  private getStatusCode(error: unknown): number | undefined {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      // Check various common status code properties
      if (err.status) return err.status;
      if (err.statusCode) return err.statusCode;
      if (err.response?.status) return err.response.status;
      if (err.response?.statusCode) return err.response.statusCode;
      if (err.code && typeof err.code === 'number') return err.code;
    }
    return undefined;
  }

  /**
   * Check if error is a rate limit error based on message
   */
  private isRateLimitError(message: string): boolean {
    const rateLimitPatterns = [
      /rate limit/i,
      /too many requests/i,
      /quota exceeded/i,
      /throttled/i,
      /exceeded.*limit/i,
      /limit.*exceeded/i,  // Added reverse pattern for "limit exceeded"
      /slow down/i,
    ];
    return rateLimitPatterns.some(pattern => pattern.test(message));
  }

  /**
   * Check if error is a network error
   */
  private isNetworkError(error: unknown, message: string): boolean {
    const networkPatterns = [
      /ECONNREFUSED/i,
      /ECONNRESET/i,
      /ETIMEDOUT/i,
      /EHOSTUNREACH/i,
      /ENOTFOUND/i,
      /EPIPE/i,
      /network/i,
      /timeout/i,
      /socket hang up/i,
      /request aborted/i,
    ];

    // Check error codes
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      if (err.code && typeof err.code === 'string') {
        const networkCodes = [
          'ECONNREFUSED',
          'ECONNRESET',
          'ETIMEDOUT',
          'EHOSTUNREACH',
          'ENOTFOUND',
          'EPIPE',
          'ESOCKETTIMEDOUT',
        ];
        if (networkCodes.includes(err.code)) {
          return true;
        }
      }
    }

    return networkPatterns.some(pattern => pattern.test(message));
  }

  /**
   * Check if error is due to expired token
   */
  private isExpiredTokenError(message: string): boolean {
    const expiredTokenPatterns = [
      /token.*expired/i,
      /expired.*token/i,
      /jwt.*expired/i,
      /invalid.*signature/i,
    ];
    return expiredTokenPatterns.some(pattern => pattern.test(message));
  }

  /**
   * Extract retry-after header value
   */
  private extractRetryAfter(error: unknown): number | undefined {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      const retryAfter = err.response?.headers?.['retry-after'] || 
                        err.headers?.['retry-after'] ||
                        err.retryAfter;
      
      if (retryAfter) {
        // If it's a number, it's seconds
        const seconds = parseInt(retryAfter, 10);
        if (!isNaN(seconds)) {
          return seconds * 1000;
        }
        // If it's a date string, calculate delay
        const date = new Date(retryAfter);
        if (!isNaN(date.getTime())) {
          return Math.max(0, date.getTime() - Date.now());
        }
      }
    }
    return undefined;
  }

  /**
   * Node-specific error classification
   */
  private classifyByNodeType(
    error: unknown,
    message: string,
    nodeType: string
  ): ErrorClassification | null {
    // First try node-specific classification
    let nodeSpecificResult: ErrorClassification | null = null;
    
    switch (nodeType) {
      case 'cloudinary':
        nodeSpecificResult = this.classifyCloudinaryError(error, message);
        break;
      case 'openai':
        nodeSpecificResult = this.classifyOpenAIError(error, message);
        break;
      case 'google-drive':
        nodeSpecificResult = this.classifyGoogleDriveError(error, message);
        break;
      case 'slack':
        nodeSpecificResult = this.classifySlackError(error, message);
        break;
    }
    
    // Return node-specific result if found, otherwise check for generic patterns
    if (nodeSpecificResult) {
      return nodeSpecificResult;
    }
    
    // Apply generic timeout handling for processing timeout pattern
    if (message.toLowerCase().includes('timeout') && !message.toLowerCase().includes('request')) {
      return {
        isRetryable: true,
        category: 'server',
        suggestedDelay: 5000,
      };
    }
    
    return null;
  }

  /**
   * Cloudinary-specific error classification
   */
  private classifyCloudinaryError(_error: unknown, message: string): ErrorClassification | null {
    const lowerMessage = message.toLowerCase();
    
    // Cloudinary rate limiting
    if (lowerMessage.includes('rate limit') || message.includes('429')) {
      return {
        isRetryable: true,
        category: 'rate_limit',
        suggestedDelay: 60000, // 1 minute
      };
    }

    // Cloudinary processing timeout - Override network classification to server
    if (lowerMessage.includes('processing timeout')) {
      return {
        isRetryable: true,
        category: 'server',
        suggestedDelay: 5000,
      };
    }

    return null;
  }

  /**
   * OpenAI-specific error classification
   */
  private classifyOpenAIError(error: unknown, message: string): ErrorClassification | null {
    const lowerMessage = message.toLowerCase();
    const statusCode = this.getStatusCode(error);
    
    // OpenAI rate limiting - match various patterns
    if (lowerMessage.includes('rate limit') || statusCode === 429) {
      return {
        isRetryable: true,
        category: 'rate_limit',
        suggestedDelay: 20000, // 20 seconds
      };
    }

    // OpenAI timeout - check for specific status code or message
    if (statusCode === 524 || lowerMessage.includes('request timeout')) {
      return {
        isRetryable: true,
        category: 'network',
        suggestedDelay: 5000,
      };
    }

    // Model overloaded - check status code or message
    if (statusCode === 503 || lowerMessage.includes('overloaded')) {
      return {
        isRetryable: true,
        category: 'server',
        suggestedDelay: 10000,
      };
    }

    return null;
  }

  /**
   * Google Drive-specific error classification
   */
  private classifyGoogleDriveError(error: unknown, message: string): ErrorClassification | null {
    const statusCode = this.getStatusCode(error);
    const lowerMessage = message.toLowerCase();
    
    // Token expired - Only retry 401 for Google Drive as it likely means token needs refresh
    // 403 is a permission error and should not be retried
    if (statusCode === 401 || (statusCode !== 403 && (lowerMessage.includes('invalid credentials') || lowerMessage.includes('token expired')))) {
      return {
        isRetryable: true,
        category: 'auth',
        suggestedDelay: 0, // Retry immediately after refresh
      };
    }

    // Quota exceeded
    if (message.includes('userRateLimitExceeded') || message.includes('quotaExceeded')) {
      return {
        isRetryable: true,
        category: 'rate_limit',
        suggestedDelay: 60000,
      };
    }

    return null;
  }

  /**
   * Slack-specific error classification
   */
  private classifySlackError(_error: unknown, message: string): ErrorClassification | null {
    // Slack rate limiting
    if (message.includes('rate_limited')) {
      return {
        isRetryable: true,
        category: 'rate_limit',
        suggestedDelay: 60000,
      };
    }

    // Slack platform error
    if (message.includes('slack_service_error')) {
      return {
        isRetryable: true,
        category: 'server',
        suggestedDelay: 5000,
      };
    }

    return null;
  }
}