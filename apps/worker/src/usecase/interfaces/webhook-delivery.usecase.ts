export interface WebhookPayload {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number;
  retryConfig?: {
    maxRetries: number;
    retryDelay: number;
  };
}

export interface WebhookResult {
  success: boolean;
  statusCode?: number;
  response?: unknown;
  error?: string;
}

export interface IWebhookDeliveryUseCase {
  deliverWebhook(payload: WebhookPayload): Promise<WebhookResult>;
  validateWebhookPayload(payload: WebhookPayload): boolean;
}
