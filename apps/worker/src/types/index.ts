export interface WorkflowExecutionContext {
  workflowId: string;
  executionId: string;
  userId: string;
  sessionId?: string;
  startTime?: number;
  metadata?: Record<string, any>;
}

export interface NodeExecutionResult {
  success: boolean;
  output?: any;
  error?: string;
  metadata?: Record<string, any>;
}