import type { Workflow, CreateWorkflowDto, UpdateWorkflowDto } from '../../entity/workflow';
import type { Execution, CreateExecutionDto } from '../../entity/execution';

export interface IWorkflowUseCase {
  createWorkflow(data: CreateWorkflowDto): Promise<Workflow>;
  getWorkflow(id: string): Promise<Workflow>;
  listWorkflows(status?: 'draft' | 'active' | 'inactive'): Promise<Workflow[]>;
  updateWorkflow(id: string, data: UpdateWorkflowDto): Promise<Workflow>;
  deleteWorkflow(id: string): Promise<void>;
  executeWorkflow(id: string, trigger?: CreateExecutionDto['trigger']): Promise<Execution>;
  generateWebhookSecret(workflowId: string): Promise<Workflow>;
}
