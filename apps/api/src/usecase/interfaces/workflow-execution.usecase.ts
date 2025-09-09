import type { ExecutionStep } from '../../entity/execution';

export interface IWorkflowExecutionUseCase {
  handleStepCompletion(executionId: string, stepId: string, output: unknown): Promise<void>;

  handleStepFailure(executionId: string, stepId: string, error: string): Promise<void>;

  processNextNodes(
    executionId: string,
    completedNodeId: string,
    output: unknown,
  ): Promise<ExecutionStep[]>;
}
