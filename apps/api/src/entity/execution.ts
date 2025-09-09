export type ExecutionStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface ExecutionTrigger {
  type: 'manual' | 'webhook' | 'schedule' | 'api';
  data?: Record<string, any>;
}

export interface ExecutionError {
  message: string;
  stack?: string;
  code?: string;
}

export interface Execution {
  id: string;
  workflowId: string;
  userId?: string;
  status: ExecutionStatus;
  trigger: ExecutionTrigger;
  error?: ExecutionError | null;
  startedAt: Date;
  completedAt?: Date | null;
}

export interface ExecutionStep {
  id: string;
  executionId: string;
  nodeId: string;
  status: ExecutionStatus;
  input: Record<string, any>;
  output?: Record<string, any> | null;
  error?: string | null;
  startedAt: Date;
  completedAt?: Date | null;
}

export interface CreateExecutionDto {
  workflowId: string;
  trigger: ExecutionTrigger;
  status?: ExecutionStatus;
}

export interface UpdateExecutionDto {
  status?: ExecutionStatus;
  error?: ExecutionError;
  completedAt?: Date;
}

export interface CreateExecutionStepDto {
  executionId: string;
  nodeId: string;
  input: Record<string, any>;
  status?: ExecutionStatus;
}

export interface UpdateExecutionStepDto {
  status?: ExecutionStatus;
  output?: Record<string, any>;
  error?: string;
  completedAt?: Date;
}
