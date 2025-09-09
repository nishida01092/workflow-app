export interface QueueMetrics {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}

export interface ImageProcessingJob {
  executionId: string;
  stepId: string;
  nodeId: string;
  nodeType: string;
  config: Record<string, unknown>;
  input: {
    imageUrl?: string;
    metadata?: Record<string, unknown>;
  };
}

export interface IPubSubService {
  addJob<T>(
    queueName: string,
    jobName: string,
    data: T,
    opts?: {
      priority?: number;
      delay?: number;
      jobId?: string;
    },
  ): Promise<any>;

  getJob(queueName: string, jobId: string): Promise<any>;

  getQueue(name: string): any;

  getQueueMetrics(queueName: string): Promise<QueueMetrics>;

  getAllQueueMetrics(): Promise<QueueMetrics[]>;

  closeQueues(): Promise<void>;
}
