import { apiClient, handleApiResponse } from './client';
import type { components } from './types';

type WorkflowCreate = components['schemas']['V1.CreateWorkflowRequest'];
type WorkflowUpdate = components['schemas']['V1.CreateWorkflowRequest'];

export const workflowsApi = {
  async list(params?: {
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    return handleApiResponse(
      apiClient.GET('/api/v1/workflows', {
        params: { query: params },
      }),
    );
  },

  async get(id: string) {
    return handleApiResponse(
      apiClient.GET('/api/v1/workflows/{workflowId}', {
        params: { path: { workflowId: id } },
      }),
    );
  },

  async create(workflow: WorkflowCreate) {
    return handleApiResponse(
      apiClient.POST('/api/v1/workflows', {
        body: workflow,
      }),
    );
  },

  async update(id: string, workflow: WorkflowUpdate) {
    return handleApiResponse(
      apiClient.PUT('/api/v1/workflows/{workflowId}', {
        params: { path: { workflowId: id } },
        body: workflow,
      }),
    );
  },

  async delete(id: string) {
    return handleApiResponse(
      apiClient.DELETE('/api/v1/workflows/{workflowId}', {
        params: { path: { workflowId: id } },
      }),
      true, // Allow empty response for DELETE operation
    );
  },

  async validate(id: string) {
    return handleApiResponse(
      apiClient.POST('/api/v1/workflows/{workflowId}/validate', {
        params: { path: { workflowId: id } },
      }),
    );
  },
};
