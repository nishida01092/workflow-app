/**
 * Error tracking service integration
 * This can be used with services like Sentry, LogRocket, or custom error tracking
 */

import { useEffect } from 'react';

// Sentry is not installed in this project
// In a real project, you would install @sentry/react

interface ErrorContext {
  user?: {
    id?: string;
    email?: string;
  };
  tags?: Record<string, string>;
  extra?: Record<string, any>;
  level?: 'error' | 'warning' | 'info';
}

class ErrorTrackingService {
  private initialized = false;
  private queue: Array<{ error: Error; context?: ErrorContext }> = [];

  /**
   * Initialize error tracking service
   */
  async initialize(config: {
    dsn?: string;
    environment?: string;
    release?: string;
    sampleRate?: number;
  }) {
    if (this.initialized) return;

    try {
      // Sentry is not installed in this project, so we'll use a mock implementation
      // In a real project, you would install @sentry/react
      console.log('[ErrorTracking] Initialized with config:', config);

      this.initialized = true;

      // Process queued errors
      this.processQueue();
    } catch (error) {
      console.error('Failed to initialize error tracking:', error);
    }
  }

  /**
   * Process queued errors
   */
  private processQueue() {
    this.queue.forEach(({ error, context }) => {
      this.captureException(error, context);
    });
    this.queue = [];
  }

  /**
   * Capture an exception
   */
  captureException(error: Error, context?: ErrorContext) {
    if (!this.initialized) {
      // Queue error if not initialized
      this.queue.push({ error, context });
      return;
    }

    try {
      // Mock implementation - just log to console
      console.error('[ErrorTracking] Captured exception:', {
        error: error.message,
        stack: error.stack,
        context,
      });

      // Also send to custom error tracking endpoint
      this.sendToCustomEndpoint(error, context);
    } catch (err) {
      console.error('Failed to capture exception:', err);
    }
  }

  /**
   * Capture a message
   */
  captureMessage(message: string, level: 'error' | 'warning' | 'info' = 'info') {
    try {
      // Mock implementation
      console.log(`[ErrorTracking] ${level}:`, message);
    } catch (error) {
      console.error('Failed to capture message:', error);
    }
  }

  /**
   * Set user context
   */
  setUser(user: { id?: string; email?: string; username?: string }) {
    try {
      // Mock implementation
      console.log('[ErrorTracking] User set:', user);
    } catch (error) {
      console.error('Failed to set user:', error);
    }
  }

  /**
   * Add breadcrumb
   */
  addBreadcrumb(breadcrumb: {
    message: string;
    category?: string;
    level?: 'debug' | 'info' | 'warning' | 'error' | 'critical';
    data?: Record<string, any>;
  }) {
    try {
      // Mock implementation
      console.log('[ErrorTracking] Breadcrumb:', breadcrumb);
    } catch (error) {
      console.error('Failed to add breadcrumb:', error);
    }
  }

  /**
   * Start a transaction
   */
  startTransaction(name: string, op: string) {
    try {
      // Mock implementation
      console.log('[ErrorTracking] Transaction started:', { name, op });
      return null;
    } catch (error) {
      console.error('Failed to start transaction:', error);
      return null;
    }
  }

  /**
   * Send error to custom endpoint
   */
  private async sendToCustomEndpoint(error: Error, context?: ErrorContext) {
    try {
      const errorData = {
        message: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString(),
        context,
        url: window.location.href,
        userAgent: navigator.userAgent,
      };

      // Only send in production
      if (process.env.NODE_ENV === 'production') {
        await fetch('/api/v1/errors', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(errorData),
        });
      }
    } catch (err) {
      console.error('Failed to send error to custom endpoint:', err);
    }
  }
}

// Export singleton instance
export const errorTracking = new ErrorTrackingService();

// React hook for error tracking
export function useErrorTracking() {
  useEffect(() => {
    // Initialize on mount
    errorTracking.initialize({
      environment: process.env.NODE_ENV,
      sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    });
  }, []);

  return errorTracking;
}

// Error boundary integration
export function reportErrorToBoundary(error: Error, errorInfo: any) {
  errorTracking.captureException(error, {
    extra: {
      errorInfo,
      componentStack: errorInfo?.componentStack,
    },
    level: 'error',
  });
}
