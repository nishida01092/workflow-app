/**
 * Retry management service with exponential backoff
 */

import { ErrorClassifier, type ErrorClassification } from './error-classifier';

export interface RetryConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitterPercent?: number;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
  finalDelay?: number;
}

export interface RetryOptions {
  nodeType?: string;
  onRetry?: (attempt: number, error: unknown, delay: number) => void | Promise<void>;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  config?: Partial<RetryConfig>;
}

export class RetryManager {
  private readonly defaultConfig: RetryConfig = {
    maxAttempts: 3,
    initialDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    backoffMultiplier: 2,
    jitterPercent: 0.2, // ±20% jitter
  };

  private readonly errorClassifier: ErrorClassifier;

  constructor(errorClassifier?: ErrorClassifier) {
    this.errorClassifier = errorClassifier || new ErrorClassifier();
  }

  /**
   * Calculate delay with exponential backoff and jitter
   */
  calculateDelay(attemptNumber: number, config?: Partial<RetryConfig>): number {
    const mergedConfig = { ...this.defaultConfig, ...config };
    
    // Calculate base delay using exponential backoff
    const baseDelay = Math.min(
      mergedConfig.initialDelay * Math.pow(mergedConfig.backoffMultiplier, attemptNumber - 1),
      mergedConfig.maxDelay
    );

    // Add jitter to prevent thundering herd
    const jitterRange = baseDelay * (mergedConfig.jitterPercent || 0);
    const jitter = (Math.random() - 0.5) * 2 * jitterRange;

    return Math.max(0, Math.round(baseDelay + jitter));
  }

  /**
   * Execute a function with retry logic
   */
  async executeWithRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<RetryResult<T>> {
    const config = { ...this.defaultConfig, ...options.config };
    let lastError: unknown;
    let lastDelay: number = 0;
    let actualAttempts = 0;

    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      actualAttempts = attempt;
      try {
        const data = await fn();
        return {
          success: true,
          data,
          attempts: attempt,
        };
      } catch (error) {
        lastError = error;

        // Check if we should retry
        if (attempt >= config.maxAttempts) {
          break;
        }

        // Check with error classifier
        const classification = this.errorClassifier.classify(error, options.nodeType || 'unknown');
        const shouldRetry = options.shouldRetry
          ? options.shouldRetry(error, attempt)
          : classification.isRetryable;

        if (!shouldRetry) {
          break;
        }

        // Calculate delay
        lastDelay = classification.suggestedDelay || this.calculateDelay(attempt, config);

        // Call retry callback if provided
        if (options.onRetry) {
          await options.onRetry(attempt, error, lastDelay);
        }

        // Wait before retrying
        if (lastDelay > 0) {
          await this.sleep(lastDelay);
        }
      }
    }

    // All attempts failed
    return {
      success: false,
      error: lastError instanceof Error ? lastError : new Error(String(lastError)),
      attempts: actualAttempts,
      finalDelay: lastDelay,
    };
  }

  /**
   * Execute with retry and throw on failure
   */
  async executeWithRetryOrThrow<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const result = await this.executeWithRetry(fn, options);
    
    if (!result.success) {
      throw result.error;
    }

    return result.data as T;
  }

  /**
   * Check if an error should be retried based on classification
   */
  shouldRetry(error: unknown, nodeType: string, attempt: number, maxAttempts: number): boolean {
    if (attempt >= maxAttempts) {
      return false;
    }

    const classification = this.errorClassifier.classify(error, nodeType);
    return classification.isRetryable;
  }

  /**
   * Get retry metadata for an error
   */
  getRetryMetadata(
    error: unknown,
    nodeType: string,
    attempt: number
  ): {
    shouldRetry: boolean;
    delay: number;
    classification: ErrorClassification;
  } {
    const classification = this.errorClassifier.classify(error, nodeType);
    const delay = classification.suggestedDelay || this.calculateDelay(attempt);

    return {
      shouldRetry: classification.isRetryable,
      delay,
      classification,
    };
  }

  /**
   * Create a retry configuration for specific node types
   */
  getNodeRetryConfig(nodeType: string): Partial<RetryConfig> {
    const nodeConfigs: Record<string, Partial<RetryConfig>> = {
      cloudinary: {
        maxAttempts: 3,
        initialDelay: 2000,
        maxDelay: 60000,
        backoffMultiplier: 2,
      },
      openai: {
        maxAttempts: 3,
        initialDelay: 1000,
        maxDelay: 20000,
        backoffMultiplier: 2,
      },
      'google-drive': {
        maxAttempts: 3,
        initialDelay: 1000,
        maxDelay: 30000,
        backoffMultiplier: 2,
      },
      slack: {
        maxAttempts: 3,
        initialDelay: 1000,
        maxDelay: 60000,
        backoffMultiplier: 3,
      },
      http: {
        maxAttempts: 3,
        initialDelay: 1000,
        maxDelay: 15000,
        backoffMultiplier: 2,
      },
      default: {
        maxAttempts: 3,
        initialDelay: 1000,
        maxDelay: 30000,
        backoffMultiplier: 2,
      },
    };

    return nodeConfigs[nodeType] ?? nodeConfigs['default']!;
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Format retry information for logging
   */
  formatRetryInfo(
    attempt: number,
    maxAttempts: number,
    delay: number,
    error: unknown
  ): string {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return `Retry attempt ${attempt}/${maxAttempts} after ${delay}ms delay. Error: ${errorMessage}`;
  }

  /**
   * Calculate total possible delay for all retries
   */
  calculateMaxTotalDelay(config?: Partial<RetryConfig>): number {
    const mergedConfig = { ...this.defaultConfig, ...config };
    let totalDelay = 0;

    for (let attempt = 1; attempt < mergedConfig.maxAttempts; attempt++) {
      const delay = Math.min(
        mergedConfig.initialDelay * Math.pow(mergedConfig.backoffMultiplier, attempt - 1),
        mergedConfig.maxDelay
      );
      totalDelay += delay;
    }

    return totalDelay;
  }
}