import type { ExecutionLog, CreateExecutionLogDto, LogLevel } from '../../entity/log';

export interface ILogRepository {
  findById(id: string): Promise<ExecutionLog | null>;
  findByExecutionId(executionId: string): Promise<ExecutionLog[]>;
  findByExecutionIdAndNodeId(executionId: string, nodeId: string): Promise<ExecutionLog[]>;
  findByLevel(executionId: string, level: LogLevel): Promise<ExecutionLog[]>;
  create(log: CreateExecutionLogDto): Promise<ExecutionLog>;
  deleteByExecutionId(executionId: string): Promise<void>;
}
