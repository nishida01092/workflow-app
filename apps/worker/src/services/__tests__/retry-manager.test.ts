import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RetryManager } from '../retry-manager';
import { ErrorClassifier } from '../error-classifier';

describe('RetryManager', () => {
  let retryManager: RetryManager;
  let errorClassifier: ErrorClassifier;

  beforeEach(() => {
    errorClassifier = new ErrorClassifier();
    retryManager = new RetryManager(errorClassifier);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('calculateDelay', () => {
    it('should calculate exponential backoff correctly', () => {
      const delays = [];
      for (let i = 1; i <= 5; i++) {
        delays.push(retryManager.calculateDelay(i));
      }

      // Check that delays increase exponentially
      expect(delays[0]).toBeGreaterThanOrEqual(800); // 1000ms ± 20% jitter
      expect(delays[0]).toBeLessThanOrEqual(1200);
      
      expect(delays[1]).toBeGreaterThanOrEqual(1600); // 2000ms ± 20% jitter
      expect(delays[1]).toBeLessThanOrEqual(2400);
      
      expect(delays[2]).toBeGreaterThanOrEqual(3200); // 4000ms ± 20% jitter
      expect(delays[2]).toBeLessThanOrEqual(4800);

      // Check each delay is approximately double the previous (accounting for jitter)
      for (let i = 1; i < delays.length; i++) {
        const ratio = delays[i]! / delays[i - 1]!;
        // With ±20% jitter, worst case ratio is (1.6 * 0.8) / (0.8 * 1.2) = 1.33
        // and best case is (2.4 * 1.2) / (1.6 * 0.8) = 2.25
        expect(ratio).toBeGreaterThan(1.3); // Account for jitter
        expect(ratio).toBeLessThan(2.8); // Account for jitter variation
      }
    });

    it('should respect max delay limit', () => {
      const config = {
        initialDelay: 1000,
        maxDelay: 5000,
        backoffMultiplier: 2,
        jitterPercent: 0, // No jitter for predictable tests
      };

      const delays = [];
      for (let i = 1; i <= 10; i++) {
        delays.push(retryManager.calculateDelay(i, config));
      }

      // All delays after reaching max should be at or below maxDelay
      delays.forEach(delay => {
        expect(delay).toBeLessThanOrEqual(5000);
      });
    });

    it('should add jitter to prevent thundering herd', () => {
      const delaysSample1 = [];
      const delaysSample2 = [];

      // Generate two sets of delays
      for (let i = 1; i <= 5; i++) {
        delaysSample1.push(retryManager.calculateDelay(i));
        delaysSample2.push(retryManager.calculateDelay(i));
      }

      // At least some delays should be different due to jitter
      let hasDifference = false;
      for (let i = 0; i < 5; i++) {
        if (delaysSample1[i] !== delaysSample2[i]) {
          hasDifference = true;
          break;
        }
      }
      expect(hasDifference).toBe(true);
    });
  });

  describe('executeWithRetry', () => {
    it('should return success on first attempt if function succeeds', async () => {
      const mockFn = vi.fn().mockResolvedValue('success');
      
      const result = await retryManager.executeWithRetry(mockFn);
      
      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(1);
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should retry network errors with exponential backoff', async () => {
      vi.useRealTimers(); // Use real timers for this test
      
      const mockFn = vi.fn()
        .mockRejectedValueOnce(Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' }))
        .mockRejectedValueOnce(Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' }))
        .mockResolvedValue('success');

      const result = await retryManager.executeWithRetry(mockFn, {
        nodeType: 'http',
        config: { maxAttempts: 3, initialDelay: 10, jitterPercent: 0 },
      });

      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(3);
      expect(mockFn).toHaveBeenCalledTimes(3);
      
      vi.useFakeTimers(); // Re-enable fake timers for other tests
    });

    it('should not retry validation errors', async () => {
      const validationError = { status: 400, message: 'Bad Request' };
      const mockFn = vi.fn().mockRejectedValue(validationError);

      const result = await retryManager.executeWithRetry(mockFn, {
        nodeType: 'http',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.attempts).toBe(1); // Should not retry
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should respect max retry attempts', async () => {
      const mockFn = vi.fn()
        .mockRejectedValue(Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' }));

      const promise = retryManager.executeWithRetry(mockFn, {
        nodeType: 'http',
        config: { maxAttempts: 3, initialDelay: 10 },
      });

      // Fast-forward through all retry attempts
      for (let i = 0; i < 5; i++) {
        await vi.advanceTimersByTimeAsync(1000);
      }

      const result = await promise;

      expect(result.success).toBe(false);
      expect(result.attempts).toBe(3);
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    it('should call onRetry callback when retrying', async () => {
      vi.useRealTimers(); // Use real timers for this test
      
      const onRetry = vi.fn();
      const mockFn = vi.fn()
        .mockRejectedValueOnce(Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' }))
        .mockResolvedValue('success');

      const result = await retryManager.executeWithRetry(mockFn, {
        nodeType: 'http',
        config: { maxAttempts: 2, initialDelay: 10, jitterPercent: 0 },
        onRetry,
      });

      expect(result.success).toBe(true);
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onRetry).toHaveBeenCalledWith(
        1, // attempt number
        expect.anything(), // error
        expect.any(Number) // delay
      );
      
      vi.useFakeTimers(); // Re-enable fake timers for other tests
    });

    it('should use custom shouldRetry function when provided', async () => {
      const shouldRetry = vi.fn().mockReturnValue(false);
      const mockFn = vi.fn()
        .mockRejectedValue(Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' }));

      const result = await retryManager.executeWithRetry(mockFn, {
        nodeType: 'http',
        shouldRetry,
      });

      expect(result.success).toBe(false);
      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(shouldRetry).toHaveBeenCalledWith(
        expect.anything(), // error
        1 // attempt number
      );
    });
  });

  describe('executeWithRetryOrThrow', () => {
    it('should return data on success', async () => {
      const mockFn = vi.fn().mockResolvedValue('success');
      
      const data = await retryManager.executeWithRetryOrThrow(mockFn);
      
      expect(data).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should throw error on failure', async () => {
      const error = new Error('Permanent failure');
      const mockFn = vi.fn().mockRejectedValue(error);

      await expect(
        retryManager.executeWithRetryOrThrow(mockFn, {
          config: { maxAttempts: 1 },
        })
      ).rejects.toThrow('Permanent failure');
    });
  });

  describe('getNodeRetryConfig', () => {
    it('should return specific config for known node types', () => {
      const cloudinaryConfig = retryManager.getNodeRetryConfig('cloudinary');
      expect(cloudinaryConfig.maxAttempts).toBe(3);
      expect(cloudinaryConfig.initialDelay).toBe(2000);
      expect(cloudinaryConfig.maxDelay).toBe(60000);

      const openaiConfig = retryManager.getNodeRetryConfig('openai');
      expect(openaiConfig.maxAttempts).toBe(3);
      expect(openaiConfig.initialDelay).toBe(1000);
      expect(openaiConfig.maxDelay).toBe(20000);

      const slackConfig = retryManager.getNodeRetryConfig('slack');
      expect(slackConfig.backoffMultiplier).toBe(3);
    });

    it('should return default config for unknown node types', () => {
      const config = retryManager.getNodeRetryConfig('unknown-node');
      expect(config.maxAttempts).toBe(3);
      expect(config.initialDelay).toBe(1000);
      expect(config.maxDelay).toBe(30000);
      expect(config.backoffMultiplier).toBe(2);
    });
  });

  describe('getRetryMetadata', () => {
    it('should return correct metadata for retryable errors', () => {
      const error = Object.assign(new Error('Network error'), { code: 'ECONNREFUSED' });
      const metadata = retryManager.getRetryMetadata(error, 'http', 1);

      expect(metadata.shouldRetry).toBe(true);
      expect(metadata.delay).toBeGreaterThan(0);
      expect(metadata.classification.isRetryable).toBe(true);
      expect(metadata.classification.category).toBe('network');
    });

    it('should return correct metadata for non-retryable errors', () => {
      const error = { status: 400, message: 'Bad Request' };
      const metadata = retryManager.getRetryMetadata(error, 'http', 1);

      expect(metadata.shouldRetry).toBe(false);
      expect(metadata.classification.isRetryable).toBe(false);
      expect(metadata.classification.category).toBe('validation');
    });
  });

  describe('calculateMaxTotalDelay', () => {
    it('should calculate total possible delay for all retries', () => {
      const config = {
        maxAttempts: 4,
        initialDelay: 1000,
        backoffMultiplier: 2,
        maxDelay: 10000,
      };

      const totalDelay = retryManager.calculateMaxTotalDelay(config);
      
      // Expected: 1000 + 2000 + 4000 = 7000ms
      expect(totalDelay).toBe(7000);
    });

    it('should respect max delay limit in calculation', () => {
      const config = {
        maxAttempts: 5,
        initialDelay: 1000,
        backoffMultiplier: 2,
        maxDelay: 3000,
      };

      const totalDelay = retryManager.calculateMaxTotalDelay(config);
      
      // Expected: 1000 + 2000 + 3000 + 3000 = 9000ms
      expect(totalDelay).toBe(9000);
    });
  });

  describe('formatRetryInfo', () => {
    it('should format retry information correctly', () => {
      const error = new Error('Network timeout');
      const info = retryManager.formatRetryInfo(2, 3, 2000, error);

      expect(info).toContain('Retry attempt 2/3');
      expect(info).toContain('2000ms delay');
      expect(info).toContain('Network timeout');
    });
  });
});