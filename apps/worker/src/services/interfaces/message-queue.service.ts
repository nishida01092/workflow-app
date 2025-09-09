import type { JobData, JobResult } from '../../entity/job';

export interface IMessageQueueService {
  subscribeToJobs(handler: (job: JobData) => Promise<JobResult>): Promise<void>;

  acknowledgeJob(jobId: string): Promise<void>;
  rejectJob(jobId: string, error: Error): Promise<void>;

  start(): Promise<void>;
  stop(): Promise<void>;
}
