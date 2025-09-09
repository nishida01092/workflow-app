export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface ExecutionLog {
  id: string;
  executionId: string;
  nodeId?: string | null;
  level: LogLevel;
  message: string;
  metadata?: Record<string, any> | null;
  timestamp: Date;
}

export interface CreateExecutionLogDto {
  executionId: string;
  nodeId?: string;
  level: LogLevel;
  message: string;
  metadata?: Record<string, any>;
}
