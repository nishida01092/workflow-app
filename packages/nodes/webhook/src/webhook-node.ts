import * as crypto from 'node:crypto';
import axios, { AxiosInstance } from 'axios';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { BaseUnifiedNode } from '@workflow-app/node-core';
import type {
  DynamicNodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';
import type {
  WebhookRequest,
  WebhookEndpoint,
  SendConfig,
  WebhookResponse,
  BatchWebhook,
  BatchConfig,
  BatchResult,
  ResponseConfig,
  ResponseResult,
  AuthConfig,
  AuthCredentials,
  RetryConfig,
} from './types';

export class WebhookNode extends BaseUnifiedNode {
  private httpClient: AxiosInstance;
  private server?: Hono;
  private serverInstance?: any;
  private webhookHistory: Map<string, WebhookRequest> = new Map();
  private pendingResponses: Map<string, (response: ResponseConfig) => void> = new Map();

  constructor() {
    const metadata: DynamicNodeMetadata = {
      id: 'webhook',
      name: 'Webhook',
      description: 'Send and receive webhooks, handle HTTP requests',
      version: '1.0.0',
      category: 'integration',
      supportedModes: ['trigger', 'input', 'output', 'transform'],
      defaultMode: 'output',
      // Standardized handlers - all nodes have exactly 2 handlers
      handlers: {
        input: {
          id: 'input',
          type: 'target',
          position: 'left',
          maxConnections: Infinity
        },
        output: {
          id: 'output',
          type: 'source',
          position: 'right',
          maxConnections: Infinity
        }
      },
      // Handler behavior for each mode
      handlerBehavior: {
        trigger: {
          input: { active: false }, // No input for trigger
          output: { active: true, dataType: 'object', broadcast: true }
        },
        input: {
          input: { active: true, dataType: 'object' }, // Config input
          output: { active: true, dataType: 'object', broadcast: true }
        },
        output: {
          input: { active: true, dataType: 'any', multiple: true }, // Can merge data from multiple sources
          output: { active: true, dataType: 'object', broadcast: true }
        },
        transform: {
          input: { active: true, dataType: 'array', multiple: true },
          output: { active: true, dataType: 'object', broadcast: true }
        }
      },
      // Deprecated - for backward compatibility
      portConfigurations: {
        trigger: {
          inputs: [],
          outputs: [
            { id: 'request_data', name: 'Request Data', type: 'object' },
            { id: 'headers', name: 'Headers', type: 'object' },
            { id: 'body', name: 'Body', type: 'any' },
          ],
        },
        input: {
          inputs: [
            { id: 'config', name: 'Endpoint Config', type: 'object', required: true },
          ],
          outputs: [
            { id: 'request_data', name: 'Request Data', type: 'object' },
          ],
        },
        output: {
          inputs: [
            { id: 'url', name: 'URL', type: 'string', required: true },
            { id: 'data', name: 'Data', type: 'any', required: true },
            { id: 'config', name: 'Send Config', type: 'object', required: false },
          ],
          outputs: [
            { id: 'response', name: 'Response', type: 'object' },
          ],
        },
        transform: {
          inputs: [
            { id: 'webhooks', name: 'Batch Webhooks', type: 'array', required: true },
            { id: 'config', name: 'Batch Config', type: 'object', required: false },
          ],
          outputs: [
            { id: 'results', name: 'Batch Results', type: 'object' },
          ],
        },
      },
      commonParameters: [
        {
          id: 'port',
          name: 'Server Port',
          type: 'number',
          description: 'Port for webhook server (trigger/input modes)',
          required: false,
          defaultValue: 3000,
        },
        {
          id: 'timeout',
          name: 'Request Timeout',
          type: 'number',
          description: 'Default timeout in milliseconds',
          required: false,
          defaultValue: 30000,
        },
      ],
    };

    super(metadata);

    this.httpClient = axios.create({
      timeout: this.getParameter('timeout') || 30000,
      headers: {
        'User-Agent': 'Workflow-App-Webhook-Node/1.0.0',
      },
    });
  }

  protected async executeTrigger(
    _inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const endpoint = this.getParameter('endpoint') as WebhookEndpoint;
    const port = this.getParameter('port') || 3000;

    if (!endpoint) {
      throw new NodeError('Webhook endpoint configuration is required', context.nodeId);
    }

    return new Promise((resolve, reject) => {
      try {
        this.server = new Hono();

        const path = endpoint.path || '/webhook';
        const method = endpoint.method || 'POST';

        const handler = async (c: any) => {
          try {
            const requestId = crypto.randomUUID();
            
            // Parse request body
            let body: any;
            const contentType = c.req.header('content-type');
            
            if (contentType?.includes('application/json')) {
              body = await c.req.json().catch(() => null);
            } else {
              body = await c.req.text().catch(() => null);
            }

            const url = new URL(c.req.url);
            const query: Record<string, any> = {};
            url.searchParams.forEach((value, key) => {
              query[key] = value;
            });

            const headers: Record<string, string> = {};
            c.req.raw.headers.forEach((value: string, key: string) => {
              headers[key] = value;
            });

            const webhookRequest: WebhookRequest = {
              id: requestId,
              method: c.req.method as any,
              url: c.req.url,
              path: url.pathname,
              query,
              headers,
              body,
              rawBody: typeof body === 'string' ? Buffer.from(body) : undefined,
              timestamp: new Date(),
              sourceIp: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
              userAgent: c.req.header('user-agent'),
            };

            if (endpoint.authType && endpoint.authType !== 'none') {
              const isValid = await this.validateAuth(webhookRequest, endpoint.authConfig);
              if (!isValid) {
                return c.json({ error: 'Authentication failed' }, 401);
              }
            }

            this.webhookHistory.set(requestId, webhookRequest);

            // Store response resolver for later
            this.pendingResponses.set(requestId, (responseConfig: ResponseConfig) => {
              if (responseConfig.delay) {
                setTimeout(() => {
                  if (responseConfig.headers) {
                    Object.entries(responseConfig.headers).forEach(([key, value]) => {
                      c.header(key, value);
                    });
                  }
                  
                  if (responseConfig.body !== undefined) {
                    c.status(responseConfig.statusCode);
                    return c.json(responseConfig.body);
                  } else {
                    c.status(responseConfig.statusCode);
                    return c.body(null);
                  }
                }, responseConfig.delay);
              } else {
                if (responseConfig.headers) {
                  Object.entries(responseConfig.headers).forEach(([key, value]) => {
                    c.header(key, value);
                  });
                }
                
                if (responseConfig.body !== undefined) {
                  c.status(responseConfig.statusCode);
                  return c.json(responseConfig.body);
                } else {
                  c.status(responseConfig.statusCode);
                  return c.body(null);
                }
              }
            });

            resolve({
              outputs: {
                request_data: webhookRequest,
                headers: webhookRequest.headers,
                body: webhookRequest.body,
              },
            });

            // Default response if not handled
            return c.json({ received: true, requestId }, 200);
          } catch (error) {
            reject(new NodeError(
              `Webhook processing error: ${error instanceof Error ? error.message : 'Unknown error'}`,
              context.nodeId
            ));
            return c.json({ error: 'Internal server error' }, 500);
          }
        };

        if (method === '*') {
          this.server.all(path, handler);
        } else {
          (this.server as any)[method.toLowerCase()](path, handler);
        }

        this.serverInstance = serve({
          fetch: this.server.fetch,
          port,
        });

        console.log(`Webhook server listening on port ${port} at path ${path}`);
      } catch (error) {
        reject(new NodeError(
          `Failed to start webhook server: ${error instanceof Error ? error.message : 'Unknown error'}`,
          context.nodeId
        ));
      }
    });
  }

  protected async executeInput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const config = inputs.config as WebhookEndpoint;

    if (!config || !config.url) {
      throw new NodeError('Webhook endpoint URL is required', context.nodeId);
    }

    try {
      const response = await this.httpClient.get(config.url);
      
      const webhookRequest: WebhookRequest = {
        id: crypto.randomUUID(),
        method: 'GET',
        url: config.url,
        path: new URL(config.url).pathname,
        query: {},
        headers: response.headers as any,
        body: response.data,
        timestamp: new Date(),
        sourceIp: 'external',
      };

      return {
        outputs: {
          request_data: webhookRequest,
        },
      };
    } catch (error) {
      throw new NodeError(
        `Failed to fetch webhook data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeOutput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const url = inputs.url as string;
    const data = inputs.data;
    const config = (inputs.config || {}) as SendConfig;

    if (!url) {
      throw new NodeError('Webhook URL is required', context.nodeId);
    }

    try {
      const startTime = Date.now();
      let response: WebhookResponse;
      let retries = 0;

      const sendRequest = async (): Promise<any> => {
        const headers = { ...config.headers };

        if (config.auth) {
          this.applyAuth(headers, config.auth);
        }

        return await this.httpClient.request({
          url,
          method: config.method || 'POST',
          headers,
          data,
          timeout: config.timeout || this.getParameter('timeout'),
        });
      };

      if (config.retryConfig) {
        response = await this.executeWithRetry(sendRequest, config.retryConfig);
        retries = response.retries || 0;
      } else {
        const axiosResponse = await sendRequest();
        response = {
          statusCode: axiosResponse.status,
          headers: axiosResponse.headers as any,
          body: axiosResponse.data,
          duration: Date.now() - startTime,
          timestamp: new Date(),
        };
      }

      return {
        outputs: {
          response,
        },
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const response: WebhookResponse = {
          statusCode: error.response?.status || 0,
          headers: error.response?.headers as any || {},
          body: error.response?.data || error.message,
          duration: Date.now() - Date.now(),
          timestamp: new Date(),
        };
        
        return {
          outputs: {
            response,
          },
        };
      }
      
      throw new NodeError(
        `Failed to send webhook: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.nodeId
      );
    }
  }

  protected async executeTransform(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const webhooks = inputs.webhooks as BatchWebhook[];
    const config = (inputs.config || {}) as BatchConfig;

    if (!webhooks || !Array.isArray(webhooks)) {
      throw new NodeError('Webhooks array is required for batch sending', context.nodeId);
    }

    const successful: WebhookResponse[] = [];
    const failed: Array<{ webhook: BatchWebhook; error: Error }> = [];
    const concurrency = config.concurrency || 5;
    let totalDuration = 0;

    const sendWebhook = async (webhook: BatchWebhook): Promise<void> => {
      try {
        const startTime = Date.now();
        const response = await this.httpClient.request({
          url: webhook.url,
          method: 'POST',
          headers: webhook.headers,
          data: webhook.data,
          timeout: config.timeout || this.getParameter('timeout'),
        });

        const duration = Date.now() - startTime;
        totalDuration += duration;

        successful.push({
          statusCode: response.status,
          headers: response.headers as any,
          body: response.data,
          duration,
          timestamp: new Date(),
        });
      } catch (error) {
        failed.push({
          webhook,
          error: error as Error,
        });

        if (!config.continueOnError) {
          throw error;
        }
      }
    };

    const chunks = [];
    for (let i = 0; i < webhooks.length; i += concurrency) {
      chunks.push(webhooks.slice(i, i + concurrency));
    }

    for (const chunk of chunks) {
      await Promise.allSettled(chunk.map(sendWebhook));
    }

    const result: BatchResult = {
      successful,
      failed,
      statistics: {
        total: webhooks.length,
        succeeded: successful.length,
        failed: failed.length,
        averageDuration: successful.length > 0 ? totalDuration / successful.length : 0,
      },
    };

    return {
      outputs: {
        results: result,
      },
    };
  }

  private async validateAuth(
    request: WebhookRequest,
    authConfig?: AuthConfig
  ): Promise<boolean> {
    if (!authConfig) return true;

    switch (authConfig.type) {
      case 'basic':
        return this.validateBasicAuth(request, authConfig.credentials);
      case 'bearer':
        return this.validateBearerAuth(request, authConfig.credentials);
      case 'hmac':
        return this.validateHmacAuth(request, authConfig.credentials);
      default:
        return true;
    }
  }

  private validateBasicAuth(
    request: WebhookRequest,
    credentials?: AuthCredentials
  ): boolean {
    if (!credentials || !credentials.username || !credentials.password) {
      return false;
    }

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      return false;
    }

    const encoded = authHeader.substring(6);
    const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
    const [username, password] = decoded.split(':');

    return username === credentials.username && password === credentials.password;
  }

  private validateBearerAuth(
    request: WebhookRequest,
    credentials?: AuthCredentials
  ): boolean {
    if (!credentials || !credentials.token) {
      return false;
    }

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return false;
    }

    const token = authHeader.substring(7);
    return token === credentials.token;
  }

  private validateHmacAuth(
    request: WebhookRequest,
    credentials?: AuthCredentials
  ): boolean {
    if (!credentials || !credentials.secret) {
      return false;
    }

    const algorithm = credentials.algorithm || 'sha256';
    const signatureHeader = request.headers['x-hub-signature-256'] ||
                          request.headers['x-signature'] ||
                          request.headers['x-webhook-signature'];

    if (!signatureHeader) {
      return false;
    }

    const hmac = crypto.createHmac(algorithm, credentials.secret);
    const body = typeof request.body === 'string'
      ? request.body
      : JSON.stringify(request.body);
    
    hmac.update(body);
    const expectedSignature = `${algorithm}=${hmac.digest('hex')}`;

    return signatureHeader === expectedSignature;
  }

  private applyAuth(headers: Record<string, string>, auth: AuthConfig): void {
    if (!auth.credentials) return;

    switch (auth.type) {
      case 'basic':
        if (auth.credentials.username && auth.credentials.password) {
          const encoded = Buffer.from(
            `${auth.credentials.username}:${auth.credentials.password}`
          ).toString('base64');
          headers['Authorization'] = `Basic ${encoded}`;
        }
        break;
      case 'bearer':
        if (auth.credentials.token) {
          headers['Authorization'] = `Bearer ${auth.credentials.token}`;
        }
        break;
      case 'apiKey':
        if (auth.credentials.apiKey) {
          const headerName = auth.credentials.apiKeyHeader || 'X-API-Key';
          headers[headerName] = auth.credentials.apiKey;
        }
        break;
      case 'custom':
        if (auth.credentials.customHeaders) {
          Object.assign(headers, auth.credentials.customHeaders);
        }
        break;
    }
  }

  private async executeWithRetry(
    requestFunc: () => Promise<any>,
    retryConfig: RetryConfig
  ): Promise<WebhookResponse> {
    let lastError: Error | undefined;
    let retries = 0;

    for (let i = 0; i <= retryConfig.maxRetries; i++) {
      try {
        const startTime = Date.now();
        const response = await requestFunc();
        
        const webhookResponse: WebhookResponse = {
          statusCode: response.status,
          headers: response.headers,
          body: response.data,
          duration: Date.now() - startTime,
          retries: i,
          timestamp: new Date(),
        };

        if (retryConfig.retryCondition && !retryConfig.retryCondition(webhookResponse)) {
          return webhookResponse;
        }

        if (response.status >= 200 && response.status < 300) {
          return webhookResponse;
        }

        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (error) {
        lastError = error as Error;
        retries = i;

        if (i < retryConfig.maxRetries) {
          const delay = this.calculateRetryDelay(i, retryConfig);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  private calculateRetryDelay(attempt: number, config: RetryConfig): number {
    switch (config.retryStrategy) {
      case 'exponential':
        return config.retryDelay * Math.pow(2, attempt);
      case 'linear':
        return config.retryDelay * (attempt + 1);
      case 'fixed':
      default:
        return config.retryDelay;
    }
  }

  public async respondToWebhook(
    requestId: string,
    config: ResponseConfig
  ): Promise<ResponseResult> {
    const responseResolver = this.pendingResponses.get(requestId);
    
    if (!responseResolver) {
      return {
        requestId,
        responded: false,
        timestamp: new Date(),
      };
    }

    responseResolver(config);
    this.pendingResponses.delete(requestId);

    return {
      requestId,
      responded: true,
      timestamp: new Date(),
    };
  }

  public async cleanup(): Promise<void> {
    if (this.serverInstance) {
      this.serverInstance.close();
      this.serverInstance = undefined;
      this.server = undefined;
    }
    
    this.webhookHistory.clear();
    this.pendingResponses.clear();
  }
}