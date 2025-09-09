import { create } from 'zustand';
import { executionsApi } from '../lib/api-client';
import type { components } from '../lib/api-client/types';

type Execution = components['schemas']['V1.Execution'];
type ExecutionStep = components['schemas']['V1.ExecutionStep'];
type LogEntry = components['schemas']['V1.LogEntry'];
type ExecutionStatus = components['schemas']['V1.ExecutionStatus'];

interface ExecutionFilters {
  workflowId?: string;
  status?: ExecutionStatus;
  startDate?: string;
  endDate?: string;
}

interface ExecutionState {
  executions: Execution[];
  currentExecution: Execution | null;
  executionSteps: ExecutionStep[];
  executionLogs: LogEntry[];
  filters: ExecutionFilters;
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
  isLoading: boolean;
  isLoadingDetail: boolean;
  isLoadingLogs: boolean;
  error: string | null;
  pollingInterval: NodeJS.Timeout | null;
}

interface ExecutionActions {
  loadExecutions: () => Promise<void>;
  loadExecution: (id: string) => Promise<void>;
  loadExecutionLogs: (id: string) => Promise<void>;
  cancelExecution: (id: string) => Promise<void>;
  retryExecution: (id: string) => Promise<void>;
  setFilters: (filters: Partial<ExecutionFilters>) => void;
  setPagination: (page: number, limit: number) => void;
  clearCurrentExecution: () => void;
  startPolling: (callback: () => void, interval?: number) => void;
  stopPolling: () => void;
  reset: () => void;
}

const initialState: ExecutionState = {
  executions: [],
  currentExecution: null,
  executionSteps: [],
  executionLogs: [],
  filters: {},
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
  },
  isLoading: false,
  isLoadingDetail: false,
  isLoadingLogs: false,
  error: null,
  pollingInterval: null,
};

export const useExecutionStore = create<ExecutionState & ExecutionActions>((set, get) => ({
  ...initialState,

  loadExecutions: async () => {
    set({ isLoading: true, error: null });
    try {
      const { filters, pagination } = get();
      const response = await executionsApi.list({
        ...filters,
        page: pagination.page,
        limit: pagination.limit,
      });
      
      // The response is the execution array directly
      set({
        executions: Array.isArray(response) ? response : [],
        pagination: {
          ...pagination,
          total: Array.isArray(response) ? response.length : 0,
        },
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load executions' });
    } finally {
      set({ isLoading: false });
    }
  },

  loadExecution: async (id: string) => {
    set({ isLoadingDetail: true, error: null });
    try {
      const response = await executionsApi.get(id);
      if (response) {
        set({ 
          currentExecution: response,
          executionSteps: response.steps || [] 
        });
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load execution' });
    } finally {
      set({ isLoadingDetail: false });
    }
  },


  loadExecutionLogs: async (id: string) => {
    set({ isLoadingLogs: true });
    try {
      const response = await executionsApi.getLogs(id);
      if (response && 'entries' in response) {
        set({ executionLogs: response.entries });
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load execution logs' });
    } finally {
      set({ isLoadingLogs: false });
    }
  },

  cancelExecution: async (id: string) => {
    try {
      await executionsApi.cancel(id);
      // Reload current execution to get updated status
      await get().loadExecution(id);
      // Also refresh the list if we're on the list page
      await get().loadExecutions();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to cancel execution' });
    }
  },

  retryExecution: async (id: string) => {
    try {
      await executionsApi.retry(id);
      // Reload current execution to get updated status
      await get().loadExecution(id);
      // Also refresh the list if we're on the list page
      await get().loadExecutions();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to retry execution' });
    }
  },

  setFilters: (filters: Partial<ExecutionFilters>) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
      pagination: { ...state.pagination, page: 1 }, // Reset to page 1 when filters change
    }));
  },

  setPagination: (page: number, limit: number) => {
    set((state) => ({
      pagination: { ...state.pagination, page, limit },
    }));
  },

  clearCurrentExecution: () => {
    set({
      currentExecution: null,
      executionSteps: [],
      executionLogs: [],
    });
  },

  startPolling: (callback: () => void, interval = 30000) => {
    const state = get();
    // Clear existing interval if any
    if (state.pollingInterval) {
      clearInterval(state.pollingInterval);
    }
    
    // Start new interval
    const intervalId = setInterval(callback, interval);
    set({ pollingInterval: intervalId });
  },

  stopPolling: () => {
    const state = get();
    if (state.pollingInterval) {
      clearInterval(state.pollingInterval);
      set({ pollingInterval: null });
    }
  },

  reset: () => {
    const state = get();
    // Stop polling before resetting
    if (state.pollingInterval) {
      clearInterval(state.pollingInterval);
    }
    set(initialState);
  },
}));