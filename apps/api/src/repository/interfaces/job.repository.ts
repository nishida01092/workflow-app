import type { Job, NewJob, JobStatus } from '../job.repository';

export interface IJobRepository {
  create(data: NewJob): Promise<Job>;
  findById(id: string): Promise<Job | null>;
  findByExecutionId(executionId: string): Promise<Job[]>;
  updateStatus(id: string, status: JobStatus, data?: Partial<Job>): Promise<Job | null>;
  updateMessageId(id: string, messageId: string): Promise<Job | null>;
  findPendingJobs(limit?: number): Promise<Job[]>;
  getJobStats(userId?: string): Promise<{
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  }>;
  cleanupOldJobs(daysToKeep?: number): Promise<number>;
}
