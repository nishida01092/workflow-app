import type { Execution, ExecutionStep, ExecutionStatus } from '../../entity/execution';
import type { ExecutionLog } from '../../entity/log';

export interface ExecutionFilterParams {
  workflowId?: string;
  status?: ExecutionStatus;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface IExecutionUseCase {
  listExecutions(params: ExecutionFilterParams): Promise<Execution[]>;
  getExecution(id: string): Promise<Execution>;
  getExecutionSteps(executionId: string): Promise<ExecutionStep[]>;
  cancelExecution(id: string): Promise<Execution>;
  retryExecution(id: string): Promise<Execution>;
  getExecutionLogs(executionId: string, tail?: number): Promise<ExecutionLog[]>;
}
