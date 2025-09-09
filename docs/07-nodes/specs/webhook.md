# Webhook Node Specification

**バージョン**: 2.0.0  
**ステータス**: ✅ アクションベース実装  
**最終更新**: 2025-09-02  
**カテゴリ**: Integration  

## 概要

HTTPリクエストの送受信、Webhook の待ち受け、APIとの連携を行うノード。ユーザーは「モード」を意識することなく、自然な言葉で表現されたアクションを選択できます。

## Node Metadata

```typescript
{
  id: 'webhook',
  name: 'Webhook',
  description: 'HTTPリクエストの送受信とWebhook処理',
  category: 'Integration',
  icon: '🔗',
  version: '2.0.0'
}
```

## Actions（アクション一覧）

### 1. Triggers (トリガー機能)

#### 1.1 On Webhook Received
Webhookを受信したときにトリガー

**Output**:
```typescript
{
  requestData: WebhookRequest,
  headers: Record<string, string>,
  body: any
}
```

```typescript
interface WebhookRequest {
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

interface WebhookEndpoint {
  url: string;
  path?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | '*';
  authType?: 'none' | 'basic' | 'bearer' | 'hmac' | 'signature' | 'custom';
  authConfig?: AuthConfig;
}
```

#### 1.2 On Specific Event
特定のイベントタイプでトリガー

**Output**:
```typescript
{
  eventData: EventData
}
```

```typescript
interface EventData {
  eventType: string;
  eventId: string;
  source: string;
  data: any;
  metadata: Record<string, any>;
  timestamp: Date;
}

interface EventFilter {
  eventTypes?: string[];
  sources?: string[];
  dataPath?: string; // JSONPath
  condition?: string; // Expression
}
```

### 2. Actions (アクション機能)

#### 2.1 Send Webhook
外部サービスへWebhookを送信

**Input Required**:
- `url`: string
- `data`: any
- `config`: SendConfig

**Output**:
```typescript
{
  response: WebhookResponse
}
```

```typescript
interface SendConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  auth?: AuthConfig;
  timeout?: number; // milliseconds
  retryConfig?: RetryConfig;
  transformData?: DataTransform;
  validateResponse?: ResponseValidation;
}

interface WebhookResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: any;
  duration: number; // milliseconds
  retries?: number;
  timestamp: Date;
}

interface RetryConfig {
  maxRetries: number;
  retryDelay: number; // milliseconds
  retryStrategy: 'exponential' | 'linear' | 'fixed';
  retryCondition?: (response: WebhookResponse) => boolean;
}

interface DataTransform {
  format?: 'json' | 'xml' | 'form' | 'text' | 'binary';
  template?: string; // Mustache/Handlebars template
  mapping?: Record<string, string>; // Field mapping
  script?: string; // JS transformation script
}
```

#### 2.2 Send Batch Webhooks
複数のWebhookをバッチ送信

**Input Required**:
- `webhooks`: BatchWebhook[]
- `config`: BatchConfig

**Output**:
```typescript
{
  results: BatchResult
}
```

```typescript
interface BatchWebhook {
  url: string;
  data: any;
  headers?: Record<string, string>;
  priority?: number;
}

interface BatchConfig {
  concurrency?: number;
  continueOnError?: boolean;
  timeout?: number;
  rateLimit?: RateLimitConfig;
}

interface BatchResult {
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
```

#### 2.3 Respond to Webhook
受信したWebhookにレスポンスを返す

**Input Required**:
- `requestId`: string
- `response`: ResponseConfig

**Output**:
```typescript
{
  result: ResponseResult
}
```

```typescript
interface ResponseConfig {
  statusCode: number;
  headers?: Record<string, string>;
  body?: any;
  delay?: number; // milliseconds
}

interface ResponseResult {
  requestId: string;
  responded: boolean;
  timestamp: Date;
}
```

### 3. Queries (クエリ機能)

#### 3.1 Get Webhook History
Webhook履歴を取得

**Input Required**:
- `query`: HistoryQuery

**Output**:
```typescript
{
  history: WebhookHistory[]
}
```

```typescript
interface HistoryQuery {
  type?: 'incoming' | 'outgoing' | 'all';
  startDate?: Date;
  endDate?: Date;
  status?: 'success' | 'failure' | 'pending';
  url?: string;
  limit?: number;
  offset?: number;
}

interface WebhookHistory {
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
```

#### 3.2 Get Webhook Statistics
Webhook統計情報を取得

**Input Required**:
- `config`: StatsConfig

**Output**:
```typescript
{
  statistics: WebhookStatistics
}
```

```typescript
interface StatsConfig {
  period: 'hour' | 'day' | 'week' | 'month' | 'custom';
  customPeriod?: {
    start: Date;
    end: Date;
  };
  groupBy?: 'url' | 'status' | 'hour' | 'day';
}

interface WebhookStatistics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  percentile95: number;
  percentile99: number;
  requestsPerSecond: number;
  bandwidthUsed: number; // bytes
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
```

### 4. Monitors (モニター機能)

#### 4.1 Monitor Webhook Health
Webhook エンドポイントの健全性を監視

**Input Required**:
- `config`: HealthConfig

**Output**:
```typescript
{
  health: HealthStatus[]
}
```

```typescript
interface HealthConfig {
  endpoints: Array<{
    url: string;
    method?: string;
    expectedStatusCode?: number;
    timeout?: number;
  }>;
  checkInterval: number; // seconds
  alertThreshold?: number; // consecutive failures
}

interface HealthStatus {
  url: string;
  isHealthy: boolean;
  lastCheckTime: Date;
  responseTime?: number;
  statusCode?: number;
  consecutiveFailures: number;
  uptime: number; // percentage
  error?: string;
}
```

#### 4.2 Monitor Rate Limits
レート制限の監視

**Input Required**:
- `config`: RateLimitMonitorConfig

**Output**:
```typescript
{
  status: RateLimitStatus[]
}
```

```typescript
interface RateLimitMonitorConfig {
  endpoints: string[];
  checkHeaders?: string[]; // e.g., 'X-RateLimit-Remaining'
}

interface RateLimitStatus {
  url: string;
  remaining: number;
  limit: number;
  reset: Date;
  percentageUsed: number;
  warning: boolean;
}
```

## 認証設定

### 認証タイプ
```typescript
interface AuthConfig {
  type: 'none' | 'basic' | 'bearer' | 'apiKey' | 'hmac' | 'oauth1' | 'oauth2' | 'custom';
  credentials?: AuthCredentials;
  validation?: AuthValidation;
}

interface AuthCredentials {
  // Basic Auth
  username?: string;
  password?: string;
  
  // Bearer Token
  token?: string;
  
  // API Key
  apiKey?: string;
  apiKeyHeader?: string;
  
  // HMAC
  secret?: string;
  algorithm?: 'sha1' | 'sha256' | 'sha512';
  
  // OAuth
  consumerKey?: string;
  consumerSecret?: string;
  accessToken?: string;
  accessTokenSecret?: string;
  
  // Custom
  customHeaders?: Record<string, string>;
  customScript?: string;
}

interface AuthValidation {
  validateSignature?: boolean;
  allowedIps?: string[];
  allowedDomains?: string[];
  requireHttps?: boolean;
  maxAge?: number; // seconds for timestamp validation
}
```

### セキュリティ設定
```typescript
interface SecurityConfig {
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

interface RateLimitConfig {
  requestsPerMinute?: number;
  requestsPerHour?: number;
  requestsPerDay?: number;
  burstLimit?: number;
  strategy: 'sliding-window' | 'token-bucket' | 'fixed-window';
}
```

## データ変換

### 変換パイプライン
```typescript
interface TransformPipeline {
  steps: TransformStep[];
  errorHandling?: 'stop' | 'continue' | 'fallback';
}

interface TransformStep {
  type: 'map' | 'filter' | 'reduce' | 'validate' | 'enrich' | 'script';
  config: any;
}

// マッピング変換
interface MapTransform {
  type: 'map';
  config: {
    inputPath?: string; // JSONPath
    outputPath?: string;
    mapping: Record<string, string | MappingRule>;
  };
}

interface MappingRule {
  source: string;
  target: string;
  transform?: 'uppercase' | 'lowercase' | 'number' | 'boolean' | 'date' | 'custom';
  customTransform?: string; // JS expression
  default?: any;
}

// バリデーション
interface ValidateTransform {
  type: 'validate';
  config: {
    schema?: object; // JSON Schema
    rules?: ValidationRule[];
  };
}

interface ValidationRule {
  field: string;
  type?: string;
  required?: boolean;
  pattern?: string;
  min?: number;
  max?: number;
  enum?: any[];
  custom?: string; // JS expression
}
```

## エラーハンドリング

### エラーコード
```typescript
enum WebhookErrorCode {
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
```

### エラー処理
```typescript
interface WebhookError extends Error {
  code: WebhookErrorCode;
  statusCode?: number;
  url?: string;
  details?: any;
  retryable: boolean;
  retryAfter?: number; // seconds
}

interface ErrorHandler {
  onError?: (error: WebhookError) => void;
  fallbackResponse?: any;
  alerting?: {
    enabled: boolean;
    channels: Array<'email' | 'slack' | 'pagerduty'>;
    threshold: number; // errors per minute
  };
}
```

## パフォーマンス最適化

### コネクションプール
```typescript
interface ConnectionPoolConfig {
  maxConnections: number;
  maxConnectionsPerHost: number;
  keepAlive: boolean;
  keepAliveDuration: number; // milliseconds
  timeout: number;
}
```

### キャッシング
```typescript
interface CacheConfig {
  enabled: boolean;
  ttl: number; // seconds
  maxSize: number; // entries
  cacheKey?: (request: WebhookRequest) => string;
  cacheableStatusCodes?: number[];
}
```

### バッチ処理最適化
```typescript
interface BatchOptimization {
  usePipelining: boolean;
  compressionEnabled: boolean;
  deduplication: boolean;
  priorityQueue: boolean;
}
```

## 使用例

### Webhook受信エンドポイントの設定
```typescript
const webhookReceiver = {
  id: 'wh-receiver',
  type: 'webhook',
  config: {
    enabledFeatures: {
      triggers: ['on-webhook-received']
    },
    endpoint: {
      path: '/webhooks/github',
      method: 'POST',
      authType: 'hmac',
      authConfig: {
        secret: process.env.GITHUB_WEBHOOK_SECRET,
        algorithm: 'sha256'
      }
    }
  }
};
```

### Webhook送信とレスポンス処理
```typescript
const webhookSender = {
  id: 'wh-sender',
  type: 'webhook',
  config: {
    enabledFeatures: {
      actions: ['send']
    }
  },
  inputs: {
    url: 'https://api.example.com/webhook',
    data: {
      event: 'image.processed',
      imageId: '123',
      result: 'success'
    },
    config: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': process.env.API_KEY
      },
      timeout: 5000,
      retryConfig: {
        maxRetries: 3,
        retryStrategy: 'exponential'
      }
    }
  }
};
```

### データ変換パイプライン
```typescript
const transformWebhook = {
  id: 'wh-transform',
  type: 'webhook',
  config: {
    enabledFeatures: {
      triggers: ['on-webhook-received'],
      actions: ['send']
    },
    transformPipeline: {
      steps: [
        {
          type: 'validate',
          config: {
            schema: {
              type: 'object',
              required: ['userId', 'action'],
              properties: {
                userId: { type: 'string' },
                action: { type: 'string' }
              }
            }
          }
        },
        {
          type: 'map',
          config: {
            mapping: {
              'user_id': 'userId',
              'event_type': 'action',
              'timestamp': '{{now}}'
            }
          }
        }
      ]
    }
  }
};
```

## モニタリング

### メトリクス
```typescript
interface WebhookMetrics {
  // カウンター
  totalRequests: Counter;
  successfulRequests: Counter;
  failedRequests: Counter;
  
  // ヒストグラム
  requestDuration: Histogram;
  payloadSize: Histogram;
  
  // ゲージ
  activeConnections: Gauge;
  queueSize: Gauge;
  
  // レート
  requestsPerSecond: Rate;
  errorsPerSecond: Rate;
}
```

### ログ
```typescript
interface WebhookLog {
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
```

## テスト要件

### 単体テスト
- 各機能の独立テスト
- モックHTTPサーバーの使用
- 認証メカニズムのテスト

### 統合テスト
- 実際のWebhookエンドポイントとの連携
- データ変換パイプラインのテスト
- エラーハンドリングの検証

### 負荷テスト
- 同時接続数のテスト
- レート制限のテスト
- バッチ処理の性能テスト

## 制限事項

1. **ペイロードサイズ**
   - デフォルト: 10MB
   - 最大: 100MB (設定可能)

2. **タイムアウト**
   - デフォルト: 30秒
   - 最大: 5分

3. **同時接続数**
   - デフォルト: 100
   - 最大: 1000

4. **レート制限**
   - デフォルト: 1000リクエスト/分

## 今後の拡張計画

1. **WebSocket サポート**
   - リアルタイム双方向通信
   - ストリーミングデータ対応
   - 接続管理とスケーリング

2. **GraphQL サポート**
   - GraphQL エンドポイント
   - サブスクリプション
   - スキーマ検証

3. **高度なセキュリティ**
   - Mutual TLS
   - JWT検証
   - WAF統合

4. **イベントソーシング**
   - イベントストア
   - イベント再生
   - CQRS パターン