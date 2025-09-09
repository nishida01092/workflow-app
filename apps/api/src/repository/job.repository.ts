import { getDatabase } from './db';
import type { IJobRepository } from './interfaces/job.repository';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Job {
  id: string;
  workflowId: string;
  executionId: string | null;
  userId: string;
  status: JobStatus;
  jobType: string;
  inputData: Record<string, any>;
  outputData: Record<string, any> | null;
  error: string | null;
  messageId: string | null;
  priority: number;
  attemptCount: number;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
}

export type NewJob = Omit<Job, 'id' | 'createdAt' | 'updatedAt'>;

export class JobRepository implements IJobRepository {
  private get db() {
    const database = getDatabase();
    if (!database) {
      throw new Error('Database not initialized');
    }
    return database;
  }

  async create(data: NewJob): Promise<Job> {
    const now = new Date();
    const result = await this.db`
      INSERT INTO jobs (
        workflow_id, execution_id, user_id, status, job_type, 
        input_data, output_data, error, message_id, priority, 
        attempt_count, started_at, completed_at, created_at, updated_at
      ) VALUES (
        ${data.workflowId},
        ${data.executionId},
        ${data.userId},
        ${data.status},
        ${data.jobType},
        ${JSON.stringify(data.inputData)},
        ${data.outputData ? JSON.stringify(data.outputData) : null},
        ${data.error},
        ${data.messageId},
        ${data.priority || 0},
        ${data.attemptCount || 0},
        ${data.startedAt},
        ${data.completedAt},
        ${now},
        ${now}
      )
      RETURNING *
    `;
    return this.mapToEntity(result[0]);
  }

  async findById(id: string): Promise<Job | null> {
    const result = await this.db`
      SELECT * FROM jobs WHERE id = ${id} LIMIT 1
    `;
    return result[0] ? this.mapToEntity(result[0]) : null;
  }

  async findByExecutionId(executionId: string): Promise<Job[]> {
    const results = await this.db`
      SELECT * FROM jobs 
      WHERE execution_id = ${executionId}
      ORDER BY created_at DESC
    `;
    return results.map((row: any) => this.mapToEntity(row));
  }

  async updateStatus(id: string, status: JobStatus, data?: Partial<Job>): Promise<Job | null> {
    const setClauses: string[] = [`status = $2`];
    const values: any[] = [id, status];
    let paramIndex = 3;

    if (status === 'processing' && !data?.startedAt) {
      setClauses.push(`started_at = $${paramIndex++}`);
      values.push(new Date());
    } else if ((status === 'completed' || status === 'failed') && !data?.completedAt) {
      setClauses.push(`completed_at = $${paramIndex++}`);
      values.push(new Date());
    }

    if (data) {
      if (data.outputData !== undefined) {
        setClauses.push(`output_data = $${paramIndex++}::jsonb`);
        values.push(JSON.stringify(data.outputData));
      }
      if (data.error !== undefined) {
        setClauses.push(`error = $${paramIndex++}`);
        values.push(data.error);
      }
      if (data.startedAt !== undefined) {
        setClauses.push(`started_at = $${paramIndex++}`);
        values.push(data.startedAt);
      }
      if (data.completedAt !== undefined) {
        setClauses.push(`completed_at = $${paramIndex++}`);
        values.push(data.completedAt);
      }
      if (data.attemptCount !== undefined) {
        setClauses.push(`attempt_count = $${paramIndex++}`);
        values.push(data.attemptCount);
      }
    }

    setClauses.push(`updated_at = $${paramIndex++}`);
    values.push(new Date());

    const query = `
      UPDATE jobs 
      SET ${setClauses.join(', ')}
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.db.unsafe(query, values);
    return result[0] ? this.mapToEntity(result[0]) : null;
  }

  async updateMessageId(id: string, messageId: string): Promise<Job | null> {
    const result = await this.db`
      UPDATE jobs 
      SET message_id = ${messageId}, updated_at = ${new Date()}
      WHERE id = ${id}
      RETURNING *
    `;
    return result[0] ? this.mapToEntity(result[0]) : null;
  }

  async findPendingJobs(limit: number = 10): Promise<Job[]> {
    const results = await this.db`
      SELECT * FROM jobs 
      WHERE status = 'pending'
      ORDER BY priority DESC, created_at ASC
      LIMIT ${limit}
    `;
    return results.map((row: any) => this.mapToEntity(row));
  }

  async getJobStats(userId?: string): Promise<{
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  }> {
    const query = userId
      ? this.db`
          SELECT status, COUNT(*) as count 
          FROM jobs 
          WHERE user_id = ${userId}
          GROUP BY status
        `
      : this.db`
          SELECT status, COUNT(*) as count 
          FROM jobs 
          GROUP BY status
        `;

    const results = await query;

    const stats = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
    };

    results.forEach((row: any) => {
      stats[row.status as JobStatus] = parseInt(row.count);
    });

    return stats;
  }

  async cleanupOldJobs(daysToKeep: number = 7): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.db`
      DELETE FROM jobs 
      WHERE status = 'completed' 
      AND completed_at < ${cutoffDate}
    `;

    return result.count;
  }

  private mapToEntity(row: any): Job {
    return {
      id: row.id,
      workflowId: row.workflow_id || row.workflowId,
      executionId: row.execution_id || row.executionId,
      userId: row.user_id || row.userId,
      status: row.status,
      jobType: row.job_type || row.jobType,
      inputData:
        typeof row.input_data === 'string'
          ? JSON.parse(row.input_data)
          : row.inputData || row.input_data,
      outputData: row.output_data
        ? typeof row.output_data === 'string'
          ? JSON.parse(row.output_data)
          : row.output_data
        : row.outputData || null,
      error: row.error,
      messageId: row.message_id || row.messageId,
      priority: row.priority || 0,
      attemptCount: row.attempt_count || row.attemptCount || 0,
      createdAt: row.created_at || row.createdAt,
      startedAt: row.started_at || row.startedAt,
      completedAt: row.completed_at || row.completedAt,
      updatedAt: row.updated_at || row.updatedAt,
    };
  }
}
