import type { Workflow, CreateWorkflowDto, UpdateWorkflowDto } from '../../entity/workflow';

export interface IWorkflowRepository {
  findById(id: string): Promise<Workflow | null>;
  findAll(): Promise<Workflow[]>;
  findByStatus(status: 'draft' | 'active' | 'inactive'): Promise<Workflow[]>;
  create(workflow: CreateWorkflowDto): Promise<Workflow>;
  update(id: string, workflow: UpdateWorkflowDto): Promise<Workflow>;
  delete(id: string): Promise<void>;
  exists(id: string): Promise<boolean>;
}
