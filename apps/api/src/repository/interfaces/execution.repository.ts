import type {
  Execution,
  ExecutionStep,
  CreateExecutionDto,
  UpdateExecutionDto,
  CreateExecutionStepDto,
  UpdateExecutionStepDto,
  ExecutionStatus,
} from '../../entity/execution';

export interface IExecutionRepository {
  findById(id: string): Promise<Execution | null>;
  findByWorkflowId(workflowId: string): Promise<Execution[]>;
  findByStatus(status: ExecutionStatus): Promise<Execution[]>;
  create(execution: CreateExecutionDto): Promise<Execution>;
  update(id: string, execution: UpdateExecutionDto): Promise<Execution>;
  delete(id: string): Promise<void>;

  findStepById(id: string): Promise<ExecutionStep | null>;
  findStepsByExecutionId(executionId: string): Promise<ExecutionStep[]>;
  createStep(step: CreateExecutionStepDto): Promise<ExecutionStep>;
  updateStep(id: string, step: UpdateExecutionStepDto): Promise<ExecutionStep>;
}
