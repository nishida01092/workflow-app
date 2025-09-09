import { describe, it, expect } from 'vitest';
import { ErrorClassifier } from '../error-classifier';

describe('ErrorClassifier', () => {
  let classifier: ErrorClassifier;

  beforeEach(() => {
    classifier = new ErrorClassifier();
  });

  describe('HTTP Status Code Classification', () => {
    it('should classify 429 (rate limit) as retryable', () => {
      const error = { status: 429, message: 'Too Many Requests' };
      const result = classifier.classify(error, 'http');

      expect(result.isRetryable).toBe(true);
      expect(result.category).toBe('rate_limit');
      expect(result.suggestedDelay).toBeGreaterThan(0);
    });

    it('should classify 500-599 (server errors) as retryable', () => {
      const errors = [
        { status: 500, message: 'Internal Server Error' },
        { status: 502, message: 'Bad Gateway' },
        { status: 503, message: 'Service Unavailable' },
      ];

      errors.forEach(error => {
        const result = classifier.classify(error, 'http');
        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('server');
      });
    });

    it('should classify 401/403 (auth errors) as non-retryable', () => {
      const errors = [
        { status: 401, message: 'Unauthorized' },
        { status: 403, message: 'Forbidden' },
      ];

      errors.forEach(error => {
        const result = classifier.classify(error, 'http');
        expect(result.isRetryable).toBe(false);
        expect(result.category).toBe('auth');
      });
    });

    it('should classify 400/422 (validation errors) as non-retryable', () => {
      const errors = [
        { status: 400, message: 'Bad Request' },
        { status: 422, message: 'Unprocessable Entity' },
      ];

      errors.forEach(error => {
        const result = classifier.classify(error, 'http');
        expect(result.isRetryable).toBe(false);
        expect(result.category).toBe('validation');
      });
    });

    it('should handle expired token errors as retryable auth errors', () => {
      const error = { status: 401, message: 'Token has expired' };
      const result = classifier.classify(error, 'http');

      expect(result.isRetryable).toBe(true);
      expect(result.category).toBe('auth');
      expect(result.suggestedDelay).toBe(0); // Retry immediately after refresh
    });
  });

  describe('Network Error Classification', () => {
    it('should classify network errors as retryable', () => {
      const networkErrors = [
        { code: 'ECONNREFUSED', message: 'Connection refused' },
        { code: 'ECONNRESET', message: 'Connection reset by peer' },
        { code: 'ETIMEDOUT', message: 'Request timeout' },
        { code: 'EHOSTUNREACH', message: 'Host unreachable' },
        { code: 'ENOTFOUND', message: 'DNS lookup failed' },
      ];

      networkErrors.forEach(error => {
        const result = classifier.classify(error, 'http');
        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('network');
      });
    });

    it('should detect network errors from message patterns', () => {
      const errors = [
        'Network error occurred',
        'Request timeout after 30s',
        'Socket hang up',
      ];

      errors.forEach(errorMessage => {
        const result = classifier.classify(new Error(errorMessage), 'http');
        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('network');
      });
    });
  });

  describe('Rate Limiting Detection', () => {
    it('should detect rate limiting from error messages', () => {
      const rateLimitMessages = [
        'Rate limit exceeded',
        'Too many requests',
        'Quota exceeded',
        'You are being throttled',
        'Request limit exceeded for today',
      ];

      rateLimitMessages.forEach(message => {
        const result = classifier.classify(new Error(message), 'http');
        expect(result.isRetryable, `Message "${message}" should be retryable`).toBe(true);
        expect(result.category, `Message "${message}" should be rate_limit`).toBe('rate_limit');
      });
    });

    it('should extract retry-after header value', () => {
      const error = {
        status: 429,
        response: {
          headers: {
            'retry-after': '60',
          },
        },
      };

      const result = classifier.classify(error, 'http');
      expect(result.isRetryable).toBe(true);
      expect(result.category).toBe('rate_limit');
      expect(result.suggestedDelay).toBe(60000); // 60 seconds in milliseconds
    });
  });

  describe('Node-specific Classification', () => {
    describe('Cloudinary', () => {
      it('should classify Cloudinary rate limiting as retryable', () => {
        const error = new Error('Rate limit: Too many transformations');
        const result = classifier.classify(error, 'cloudinary');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('rate_limit');
        expect(result.suggestedDelay).toBe(60000);
      });

      it('should classify Cloudinary processing timeout as retryable', () => {
        const error = new Error('Processing timeout');
        const result = classifier.classify(error, 'cloudinary');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('server');
        expect(result.suggestedDelay).toBe(5000);
      });
    });

    describe('OpenAI', () => {
      it('should classify OpenAI rate limiting as retryable', () => {
        const error = new Error('Rate limit reached for requests');
        const result = classifier.classify(error, 'openai');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('rate_limit');
        expect(result.suggestedDelay).toBe(20000);
      });

      it('should classify OpenAI model overload as retryable', () => {
        const error = { status: 503, message: 'The model is overloaded' };
        const result = classifier.classify(error, 'openai');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('server');
        expect(result.suggestedDelay).toBe(10000);
      });

      it('should classify OpenAI timeout as retryable', () => {
        const error = { status: 524, message: 'Request timeout' };
        const result = classifier.classify(error, 'openai');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('network');
        expect(result.suggestedDelay).toBe(5000);
      });
    });

    describe('Google Drive', () => {
      it('should classify expired credentials as retryable auth error', () => {
        const error = { status: 401, message: 'Invalid Credentials' };
        const result = classifier.classify(error, 'google-drive');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('auth');
        expect(result.suggestedDelay).toBe(0); // Retry immediately after refresh
      });

      it('should classify quota exceeded as retryable', () => {
        const error = new Error('userRateLimitExceeded');
        const result = classifier.classify(error, 'google-drive');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('rate_limit');
        expect(result.suggestedDelay).toBe(60000);
      });
    });

    describe('Slack', () => {
      it('should classify Slack rate limiting as retryable', () => {
        const error = new Error('rate_limited');
        const result = classifier.classify(error, 'slack');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('rate_limit');
        expect(result.suggestedDelay).toBe(60000);
      });

      it('should classify Slack platform errors as retryable', () => {
        const error = new Error('slack_service_error');
        const result = classifier.classify(error, 'slack');

        expect(result.isRetryable).toBe(true);
        expect(result.category).toBe('server');
        expect(result.suggestedDelay).toBe(5000);
      });
    });
  });

  describe('Unknown Errors', () => {
    it('should classify unknown errors as non-retryable', () => {
      const error = new Error('Some unknown error');
      const result = classifier.classify(error, 'unknown-node');

      expect(result.isRetryable).toBe(false);
      expect(result.category).toBe('unknown');
    });

    it('should handle non-Error objects gracefully', () => {
      const errors = [
        'String error',
        123,
        null,
        undefined,
        { custom: 'error' },
      ];

      errors.forEach(error => {
        const result = classifier.classify(error, 'http');
        expect(result).toBeDefined();
        expect(result.category).toBeDefined();
      });
    });
  });
});