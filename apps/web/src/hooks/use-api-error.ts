import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  parseApiError,
  showErrorToast,
  ErrorType,
  retryRequest,
  logError,
} from '../utils/error-handling';
import type { ApiError } from '../utils/error-handling';

interface UseApiErrorOptions {
  showToast?: boolean;
  autoRetry?: boolean;
  maxRetries?: number;
  onError?: (error: ApiError) => void;
  redirectOn401?: boolean;
}

export function useApiError(options: UseApiErrorOptions = {}) {
  const {
    showToast = true,
    autoRetry = false,
    maxRetries = 3,
    onError,
    redirectOn401 = true,
  } = options;

  const navigate = useNavigate();
  const [error, setError] = useState<ApiError | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const retryCount = useRef(0);

  const handleError = useCallback(
    async (err: any) => {
      const apiError = parseApiError(err);
      setError(apiError);

      // Log error
      logError(err, {
        component: 'useApiError',
        options,
      });

      // Handle authentication errors
      if (apiError.type === ErrorType.AUTHENTICATION && redirectOn401) {
        navigate('/login', {
          state: { from: window.location.pathname },
        });
        return;
      }

      // Show toast if enabled
      if (showToast) {
        showErrorToast(apiError);
      }

      // Call custom error handler
      if (onError) {
        onError(apiError);
      }

      // Auto retry if enabled
      if (autoRetry && retryCount.current < maxRetries) {
        const shouldRetry =
          apiError.type === ErrorType.NETWORK ||
          (apiError.type === ErrorType.SERVER && apiError.statusCode !== 500);

        if (shouldRetry) {
          setIsRetrying(true);
          retryCount.current += 1;
        }
      }
    },
    [showToast, autoRetry, maxRetries, onError, redirectOn401, navigate, options],
  );

  const clearError = useCallback(() => {
    setError(null);
    retryCount.current = 0;
    setIsRetrying(false);
  }, []);

  const retry = useCallback(() => {
    clearError();
    setIsRetrying(true);
  }, [clearError]);

  // Reset retry count when error changes
  useEffect(() => {
    if (!error) {
      retryCount.current = 0;
    }
  }, [error]);

  return {
    error,
    isRetrying,
    handleError,
    clearError,
    retry,
    retryCount: retryCount.current,
  };
}

// Hook for handling API calls with error handling
export function useApiCall<T = any>(
  apiCall: (...args: any[]) => Promise<T>,
  options: UseApiErrorOptions = {},
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const { error, isRetrying, handleError, clearError } = useApiError(options);

  const execute = useCallback(
    async (...args: any[]) => {
      setLoading(true);
      clearError();

      try {
        const result = await apiCall(...args);
        setData(result);
        return result;
      } catch (err) {
        await handleError(err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [apiCall, handleError, clearError],
  );

  const executeWithRetry = useCallback(
    async (...args: any[]) => {
      try {
        return await retryRequest(() => execute(...args), {
          maxRetries: options.maxRetries || 3,
          shouldRetry: (err) => {
            const apiError = parseApiError(err);
            return apiError.type === ErrorType.NETWORK || apiError.type === ErrorType.SERVER;
          },
        });
      } catch (err) {
        // Error already handled in execute
        throw err;
      }
    },
    [execute, options.maxRetries],
  );

  return {
    data,
    loading,
    error,
    isRetrying,
    execute: options.autoRetry ? executeWithRetry : execute,
    retry: () => executeWithRetry(),
    clearError,
  };
}

// Hook for handling form submissions with error handling
export function useFormSubmit<T = any>(
  onSubmit: (data: T) => Promise<void>,
  options: UseApiErrorOptions & {
    onSuccess?: () => void;
    saveOnError?: boolean;
    storageKey?: string;
  } = {},
) {
  const { saveOnError = true, storageKey, onSuccess, ...errorOptions } = options;
  const { error, isRetrying, handleError, clearError } = useApiError(errorOptions);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = useCallback(
    async (data: T) => {
      setIsSubmitting(true);
      clearError();

      try {
        await onSubmit(data);

        // Clear saved data on success
        if (storageKey) {
          localStorage.removeItem(`form-data-${storageKey}`);
        }

        if (onSuccess) {
          onSuccess();
        }
      } catch (err) {
        // Save form data on error if enabled
        if (saveOnError && storageKey) {
          try {
            localStorage.setItem(
              `form-data-${storageKey}`,
              JSON.stringify({
                data,
                timestamp: new Date().toISOString(),
              }),
            );
          } catch (e) {
            console.error('Failed to save form data:', e);
          }
        }

        await handleError(err);
        throw err;
      } finally {
        setIsSubmitting(false);
      }
    },
    [onSubmit, handleError, clearError, saveOnError, storageKey, onSuccess],
  );

  const getSavedData = useCallback((): T | null => {
    if (!storageKey) return null;

    try {
      const saved = localStorage.getItem(`form-data-${storageKey}`);
      if (saved) {
        const { data, timestamp } = JSON.parse(saved);
        // Only return data if it's less than 24 hours old
        if (new Date().getTime() - new Date(timestamp).getTime() < 24 * 60 * 60 * 1000) {
          return data;
        }
      }
    } catch (e) {
      console.error('Failed to retrieve saved form data:', e);
    }
    return null;
  }, [storageKey]);

  const clearSavedData = useCallback(() => {
    if (storageKey) {
      localStorage.removeItem(`form-data-${storageKey}`);
    }
  }, [storageKey]);

  return {
    handleSubmit,
    isSubmitting,
    error,
    isRetrying,
    clearError,
    getSavedData,
    clearSavedData,
  };
}
