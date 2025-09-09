import { apiClient, handleApiResponse } from './client';
import type { components } from './types';

type ExecutionStatus = components['schemas']['V1.ExecutionStatus'];

export const executionsApi = {
  async list(params?: {
    workflowId?: string;
    status?: ExecutionStatus;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    return handleApiResponse(
      apiClient.GET('/api/v1/executions', {
        params: { query: params },
      }),
    );
  },

  async get(id: string) {
    return handleApiResponse(
      apiClient.GET('/api/v1/executions/{executionId}', {
        params: { path: { executionId: id } },
      }),
    );
  },

  async cancel(id: string) {
    return handleApiResponse(
      apiClient.POST('/api/v1/executions/{executionId}/cancel', {
        params: { path: { executionId: id } },
      }),
    );
  },

  async retry(id: string) {
    return handleApiResponse(
      apiClient.POST('/api/v1/executions/{executionId}/retry', {
        params: { path: { executionId: id } },
      }),
    );
  },

  async getLogs(id: string) {
    return handleApiResponse(
      apiClient.GET('/api/v1/executions/{executionId}/logs', {
        params: { path: { executionId: id } },
      }),
    );
  },

  async trigger(workflowId: string, payload: { imageUrl: string }) {
    return handleApiResponse(
      apiClient.POST('/api/v1/webhooks/{workflowId}', {
        params: { path: { workflowId } },
        body: payload,
      }),
    );
  },
};
