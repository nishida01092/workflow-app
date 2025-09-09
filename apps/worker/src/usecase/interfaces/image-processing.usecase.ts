import type { JobData, JobResult } from '../../entity/job';

export interface IImageProcessingUseCase {
  processJob(jobData: JobData): Promise<JobResult>;
  handleJobFailure(jobData: JobData, error: Error): Promise<void>;
  validateJobData(jobData: JobData): boolean;
}
