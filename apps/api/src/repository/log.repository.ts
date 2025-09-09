import { getDatabase } from './db';
import type { ILogRepository } from './interfaces/log.repository';
import type { ExecutionLog, CreateExecutionLogDto, LogLevel } from '../entity/log';

export class LogRepository implements ILogRepository {
  private get db() {
    const database = getDatabase();
    if (!database) {
      throw new Error('Database not initialized');
    }
    return database;
  }

  async findById(id: string): Promise<ExecutionLog | null> {
    const result = await this.db`
      SELECT * FROM execution_logs WHERE id = ${id} LIMIT 1
    `;

    if (!result[0]) return null;

    return this.mapToEntity(result[0]);
  }

  async findByExecutionId(executionId: string): Promise<ExecutionLog[]> {
    const results = await this.db`
      SELECT * FROM execution_logs 
      WHERE execution_id = ${executionId}
      ORDER BY timestamp
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async findByExecutionIdAndNodeId(executionId: string, nodeId: string): Promise<ExecutionLog[]> {
    const results = await this.db`
      SELECT * FROM execution_logs 
      WHERE execution_id = ${executionId} AND node_id = ${nodeId}
      ORDER BY timestamp
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async findByLevel(executionId: string, level: LogLevel): Promise<ExecutionLog[]> {
    const results = await this.db`
      SELECT * FROM execution_logs 
      WHERE execution_id = ${executionId} AND level = ${level}
      ORDER BY timestamp
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async create(log: CreateExecutionLogDto): Promise<ExecutionLog> {
    const now = new Date();
    const result = await this.db`
      INSERT INTO execution_logs (
        execution_id, node_id, level, message, metadata, timestamp
      ) VALUES (
        ${log.executionId},
        ${log.nodeId || null},
        ${log.level},
        ${log.message},
        ${log.metadata ? JSON.stringify(log.metadata) : null},
        ${now}
      )
      RETURNING *
    `;

    return this.mapToEntity(result[0]);
  }

  async deleteByExecutionId(executionId: string): Promise<void> {
    await this.db`
      DELETE FROM execution_logs WHERE execution_id = ${executionId}
    `;
  }

  private mapToEntity(row: any): ExecutionLog {
    return {
      id: row.id,
      executionId: row.execution_id || row.executionId,
      nodeId: row.node_id || row.nodeId,
      level: row.level,
      message: row.message,
      metadata: row.metadata
        ? typeof row.metadata === 'string'
          ? JSON.parse(row.metadata)
          : row.metadata
        : null,
      timestamp: row.timestamp,
    };
  }
}
