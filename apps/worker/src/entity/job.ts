export interface JobData {
  executionId: string;
  stepId: string;
  nodeType: string;
  config: unknown;
  input: {
    imageUrl?: string;
    imageBuffer?: string;
    data?: any;
  };
  userId?: string;
  retryCount?: number;
  maxRetries?: number;
  originalError?: string;
  lastAttemptAt?: string;
}

export interface JobResult {
  success: boolean;
  output?: {
    imageBuffer?: Buffer;
    outputs?: any[];
    metadata?: Record<string, unknown>;
  };
  error?: string;
  willRetry?: boolean;
  nextRetryAt?: Date;
  retryCount?: number;
}

export interface ProcessingMetadata {
  originalSize?: {
    width?: number;
    height?: number;
  };
  newSize?: {
    width?: number;
    height?: number;
  };
  format?: string;
  size?: number;
  compressionRatio?: string;
  quality?: number;
}
