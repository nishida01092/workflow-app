export interface INotificationRepository {
  notifyStepCompletion(executionId: string, stepId: string, output: unknown): Promise<void>;
  notifyStepFailure(executionId: string, stepId: string, error: string): Promise<void>;
  notifyStepProgress(executionId: string, stepId: string, progress: number): Promise<void>;
}
