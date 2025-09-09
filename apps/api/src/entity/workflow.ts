export interface WorkflowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, any>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface WorkflowConfig {
  [key: string]: any;
}

export interface Workflow {
  id: string;
  name: string;
  description?: string | null;
  status: 'draft' | 'active' | 'inactive';
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  config: WorkflowConfig;
  webhookSecret?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateWorkflowDto {
  name: string;
  description?: string;
  status?: 'draft' | 'active' | 'inactive';
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  config?: WorkflowConfig;
  webhookSecret?: string;
}

export interface UpdateWorkflowDto {
  name?: string;
  description?: string;
  status?: 'draft' | 'active' | 'inactive';
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
  config?: WorkflowConfig;
  webhookSecret?: string;
}
