export interface WebhookRequest {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  url: string;
  path: string;
  query: Record<string, string | string[]>;
  headers: Record<string, string>;
  body: any;
  rawBody?: Buffer;
  timestamp: Date;
  sourceIp: string;
  userAgent?: string;
}

export interface WebhookEndpoint {
  url: string;
  path?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | '*';
  authType?: 'none' | 'basic' | 'bearer' | 'hmac' | 'signature' | 'custom';
  authConfig?: AuthConfig;
}

export interface EventData {
  eventType: string;
  eventId: string;
  source: string;
  data: any;
  metadata: Record<string, any>;
  timestamp: Date;
}

export interface EventFilter {
  eventTypes?: string[];
  sources?: string[];
  dataPath?: string;
  condition?: string;
}

export interface SendConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  auth?: AuthConfig;
  timeout?: number;
  retryConfig?: RetryConfig;
  transformData?: DataTransform;
  validateResponse?: ResponseValidation;
}

export interface WebhookResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: any;
  duration: number;
  retries?: number;
  timestamp: Date;
}

export interface RetryConfig {
  maxRetries: number;
  retryDelay: number;
  retryStrategy: 'exponential' | 'linear' | 'fixed';
  retryCondition?: (response: WebhookResponse) => boolean;
}

export interface DataTransform {
  format?: 'json' | 'xml' | 'form' | 'text' | 'binary';
  template?: string;
  mapping?: Record<string, string>;
  script?: string;
}

export interface ResponseValidation {
  expectedStatusCode?: number | number[];
  schema?: object;
  contentType?: string;
}

export interface BatchWebhook {
  url: string;
  data: any;
  headers?: Record<string, string>;
  priority?: number;
}

export interface BatchConfig {
  concurrency?: number;
  continueOnError?: boolean;
  timeout?: number;
  rateLimit?: RateLimitConfig;
}

export interface BatchResult {
  successful: WebhookResponse[];
  failed: Array<{
    webhook: BatchWebhook;
    error: Error;
  }>;
  statistics: {
    total: number;
    succeeded: number;
    failed: number;
    averageDuration: number;
  };
}

export interface ResponseConfig {
  statusCode: number;
  headers?: Record<string, string>;
  body?: any;
  delay?: number;
}

export interface ResponseResult {
  requestId: string;
  responded: boolean;
  timestamp: Date;
}

export interface HistoryQuery {
  type?: 'incoming' | 'outgoing' | 'all';
  startDate?: Date;
  endDate?: Date;
  status?: 'success' | 'failure' | 'pending';
  url?: string;
  limit?: number;
  offset?: number;
}

export interface WebhookHistory {
  id: string;
  type: 'incoming' | 'outgoing';
  url: string;
  method: string;
  statusCode?: number;
  headers: Record<string, string>;
  body: any;
  response?: any;
  duration?: number;
  timestamp: Date;
  error?: string;
}

export interface StatsConfig {
  period: 'hour' | 'day' | 'week' | 'month' | 'custom';
  customPeriod?: {
    start: Date;
    end: Date;
  };
  groupBy?: 'url' | 'status' | 'hour' | 'day';
}

export interface WebhookStatistics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  percentile95: number;
  percentile99: number;
  requestsPerSecond: number;
  bandwidthUsed: number;
  topUrls: Array<{
    url: string;
    count: number;
  }>;
  errorDistribution: Record<string, number>;
  timeline?: Array<{
    timestamp: Date;
    count: number;
    avgResponseTime: number;
  }>;
}

export interface HealthConfig {
  endpoints: Array<{
    url: string;
    method?: string;
    expectedStatusCode?: number;
    timeout?: number;
  }>;
  checkInterval: number;
  alertThreshold?: number;
}

export interface HealthStatus {
  url: string;
  isHealthy: boolean;
  lastCheckTime: Date;
  responseTime?: number;
  statusCode?: number;
  consecutiveFailures: number;
  uptime: number;
  error?: string;
}

export interface RateLimitMonitorConfig {
  endpoints: string[];
  checkHeaders?: string[];
}

export interface RateLimitStatus {
  url: string;
  remaining: number;
  limit: number;
  reset: Date;
  percentageUsed: number;
  warning: boolean;
}

export interface AuthConfig {
  type: 'none' | 'basic' | 'bearer' | 'apiKey' | 'hmac' | 'oauth1' | 'oauth2' | 'custom';
  credentials?: AuthCredentials;
  validation?: AuthValidation;
}

export interface AuthCredentials {
  username?: string;
  password?: string;
  token?: string;
  apiKey?: string;
  apiKeyHeader?: string;
  secret?: string;
  algorithm?: 'sha1' | 'sha256' | 'sha512';
  consumerKey?: string;
  consumerSecret?: string;
  accessToken?: string;
  accessTokenSecret?: string;
  customHeaders?: Record<string, string>;
  customScript?: string;
}

export interface AuthValidation {
  validateSignature?: boolean;
  allowedIps?: string[];
  allowedDomains?: string[];
  requireHttps?: boolean;
  maxAge?: number;
}

export interface SecurityConfig {
  encryption?: {
    enabled: boolean;
    algorithm: 'aes-256-gcm' | 'aes-256-cbc';
  };
  cors?: {
    enabled: boolean;
    origins: string[];
    methods: string[];
    headers: string[];
  };
  rateLimit?: RateLimitConfig;
  ddosProtection?: boolean;
}

export interface RateLimitConfig {
  requestsPerMinute?: number;
  requestsPerHour?: number;
  requestsPerDay?: number;
  burstLimit?: number;
  strategy: 'sliding-window' | 'token-bucket' | 'fixed-window';
}

export interface TransformPipeline {
  steps: TransformStep[];
  errorHandling?: 'stop' | 'continue' | 'fallback';
}

export type TransformStep = MapTransform | ValidateTransform | FilterTransform | EnrichTransform | ScriptTransform;

export interface MapTransform {
  type: 'map';
  config: {
    inputPath?: string;
    outputPath?: string;
    mapping: Record<string, string | MappingRule>;
  };
}

export interface MappingRule {
  source: string;
  target: string;
  transform?: 'uppercase' | 'lowercase' | 'number' | 'boolean' | 'date' | 'custom';
  customTransform?: string;
  default?: any;
}

export interface ValidateTransform {
  type: 'validate';
  config: {
    schema?: object;
    rules?: ValidationRule[];
  };
}

export interface ValidationRule {
  field: string;
  type?: string;
  required?: boolean;
  pattern?: string;
  min?: number;
  max?: number;
  enum?: any[];
  custom?: string;
}

export interface FilterTransform {
  type: 'filter';
  config: {
    condition: string;
  };
}

export interface EnrichTransform {
  type: 'enrich';
  config: {
    source: string;
    target: string;
    data: any;
  };
}

export interface ScriptTransform {
  type: 'script';
  config: {
    script: string;
  };
}

export enum WebhookErrorCode {
  CONNECTION_FAILED = 'WH_001',
  TIMEOUT = 'WH_002',
  AUTHENTICATION_FAILED = 'WH_003',
  INVALID_PAYLOAD = 'WH_004',
  RATE_LIMIT_EXCEEDED = 'WH_005',
  SIGNATURE_VERIFICATION_FAILED = 'WH_006',
  TRANSFORM_ERROR = 'WH_007',
  RESPONSE_VALIDATION_FAILED = 'WH_008',
  INTERNAL_ERROR = 'WH_009',
  ENDPOINT_NOT_FOUND = 'WH_010'
}

export class WebhookError extends Error {
  constructor(
    public code: WebhookErrorCode,
    message: string,
    public statusCode?: number,
    public url?: string,
    public details?: any,
    public retryable: boolean = false,
    public retryAfter?: number
  ) {
    super(message);
    this.name = 'WebhookError';
  }
}

export interface ErrorHandler {
  onError?: (error: WebhookError) => void;
  fallbackResponse?: any;
  alerting?: {
    enabled: boolean;
    channels: Array<'email' | 'slack' | 'pagerduty'>;
    threshold: number;
  };
}

export interface ConnectionPoolConfig {
  maxConnections: number;
  maxConnectionsPerHost: number;
  keepAlive: boolean;
  keepAliveDuration: number;
  timeout: number;
}

export interface CacheConfig {
  enabled: boolean;
  ttl: number;
  maxSize: number;
  cacheKey?: (request: WebhookRequest) => string;
  cacheableStatusCodes?: number[];
}

export interface BatchOptimization {
  usePipelining: boolean;
  compressionEnabled: boolean;
  deduplication: boolean;
  priorityQueue: boolean;
}

export interface WebhookMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  requestDuration: number[];
  payloadSize: number[];
  activeConnections: number;
  queueSize: number;
  requestsPerSecond: number;
  errorsPerSecond: number;
}

export interface WebhookLog {
  level: 'debug' | 'info' | 'warn' | 'error';
  timestamp: Date;
  requestId: string;
  type: 'incoming' | 'outgoing';
  url: string;
  method: string;
  statusCode?: number;
  duration?: number;
  error?: string;
  metadata?: Record<string, any>;
}