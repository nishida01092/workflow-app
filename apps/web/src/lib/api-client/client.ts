import createClient from 'openapi-fetch';
import type { paths } from './types';

// Dynamically determine API URL based on environment
function getApiUrl(): string {
  // If VITE_API_URL is set (e.g., in development), use it
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  // For SSR, check if we're on the server
  if (typeof window === 'undefined') {
    // Server-side: use environment variables if available
    if (import.meta.env.API_URL) {
      return import.meta.env.API_URL;
    }
    return 'https://api-dev.workflow-app.app';
  }

  // Client-side: determine API URL based on current domain
  const hostname = window.location.hostname;

  if (hostname === 'dev.workflow-app.app') {
    return 'https://api-dev.workflow-app.app';
  } else if (hostname === 'workflow-app.app' || hostname === 'www.workflow-app.app') {
    return 'https://api.workflow-app.app';
  } else if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3100';
  } else if (hostname.includes('workflow-app-dev-web') && hostname.includes('run.app')) {
    // Cloud Run deployment
    return 'https://workflow-app-dev-api-954331679854.asia-northeast1.run.app';
  }

  // Default fallback
  return 'http://localhost:3100';
}

const API_BASE_URL = getApiUrl();

export const apiClient = createClient<paths>({
  baseUrl: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper function to handle API errors
export async function handleApiResponse<T>(
  response: Promise<{ data?: T; error?: any }>,
  allowEmptyResponse = false,
): Promise<T> {
  const result = await response;
  const { data, error } = result;

  if (error) {
    throw new Error(error.message || 'API request failed');
  }

  // Allow empty response for DELETE operations (204 No Content)
  if (data === undefined && !allowEmptyResponse) {
    throw new Error('No data received from API');
  }

  return data as T;
}
