# Error Handling and Logging Architecture

## Overview

The workflow-app platform implements a comprehensive error handling and logging system designed for production-grade reliability, debugging, and monitoring.

## Architecture Components

### 1. Logging System (Pino)

We use Pino as our logging library for its high performance and structured logging capabilities.

```typescript
// Core logger configuration
export const logger = pino({
  level: env.LOG_LEVEL,
  transport: env.NODE_ENV === 'development' 
    ? { target: 'pino-pretty' }
    : undefined,
  redact: ['password', 'token', 'secret', 'apiKey'],
});
```

#### Specialized Loggers
- `apiLogger`: API request/response logging
- `queueLogger`: Job queue operations
- `dbLogger`: Database operations
- `imageLogger`: Image processing operations

### 2. Error Classes Hierarchy

```typescript
AppError (Base)
├── ValidationError (400)
├── UnauthorizedError (401)
├── ForbiddenError (403)
├── NotFoundError (404)
├── ConflictError (409)
├── RateLimitError (429)
├── ImageProcessingError (422)
├── WorkflowValidationError (422)
├── InternalServerError (500)
└── ServiceUnavailableError (503)
```

### 3. Middleware Stack

1. **Request ID Middleware**: Assigns unique request IDs for tracing
2. **Request Logger**: Logs all incoming requests with metadata
3. **Error Handler**: Global error handling and response formatting

### 4. Database Schema

#### System Logs Table
```sql
CREATE TABLE system_logs (
  id TEXT PRIMARY KEY,
  request_id TEXT,
  level TEXT NOT NULL,
  component TEXT NOT NULL,
  message TEXT NOT NULL,
  error TEXT, -- JSON
  context TEXT, -- JSON
  timestamp INTEGER NOT NULL
);
```

#### Execution Logs Table
```sql
CREATE TABLE execution_logs (
  id TEXT PRIMARY KEY,
  execution_id TEXT NOT NULL,
  node_id TEXT,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata TEXT, -- JSON
  timestamp INTEGER NOT NULL
);
```

## Error Handling Flow

1. **Application Error**: Custom errors extend `AppError` with appropriate status codes
2. **Operational vs Non-operational**: Distinguishes between expected and unexpected errors
3. **Error Response Format**:
```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "MACHINE_READABLE_CODE",
    "details": {},
    "requestId": "unique-request-id",
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

## Job Error Handling and Retry Mechanism

### Overview
The platform implements a sophisticated retry mechanism for handling transient errors in external service calls and workflow processing.

### Core Components

#### 1. Error Classifier (`ErrorClassifier`)
Categorizes errors to determine retry behavior:

**Error Categories:**
- `network`: Network connectivity issues (ECONNREFUSED, ETIMEDOUT, etc.)
- `rate_limit`: API rate limiting (HTTP 429, quota exceeded)
- `auth`: Authentication failures (HTTP 401/403)
- `validation`: Input validation errors (HTTP 400/422)
- `server`: Server-side errors (HTTP 500-599)
- `unknown`: Unclassified errors

**Classification Logic:**
```typescript
// Retryable errors:
- Network errors (connection issues, timeouts)
- Rate limit errors (with suggested delay)
- Server errors (5xx status codes)
- Expired token errors (special auth case)

// Non-retryable errors:
- Validation errors (400, 422)
- Permanent auth failures (403)
- Business logic errors
```

#### 2. Retry Manager (`RetryManager`)
Implements exponential backoff with jitter:

**Configuration:**
```typescript
interface RetryConfig {
  maxAttempts: 3,        // Maximum retry attempts
  initialDelay: 1000,    // Initial delay (1 second)
  maxDelay: 30000,       // Maximum delay (30 seconds)
  backoffMultiplier: 2,  // Exponential backoff factor
  jitterPercent: 0.2     // ±20% jitter
}
```

**Node-specific Configurations:**
- **Cloudinary**: 3 attempts, 2s initial delay, 60s max
- **OpenAI**: 3 attempts, 1s initial delay, 20s max
- **Google Drive**: 3 attempts, 1s initial delay, 30s max
- **Slack**: 3 attempts, 1s initial delay, 60s max (multiplier: 3)

#### 3. Database Schema
```sql
-- Retry tracking fields in execution_steps
ALTER TABLE execution_steps ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE execution_steps ADD COLUMN last_error TEXT;
ALTER TABLE execution_steps ADD COLUMN next_retry_at TIMESTAMPTZ;
ALTER TABLE execution_steps ADD COLUMN max_retries INTEGER DEFAULT 3;

-- Retry history tracking
CREATE TABLE execution_step_retries (
  id UUID PRIMARY KEY,
  step_id UUID REFERENCES execution_steps(id),
  attempt_number INTEGER,
  error_message TEXT,
  error_type VARCHAR(50),
  error_category VARCHAR(50),
  delay_ms INTEGER,
  attempted_at TIMESTAMPTZ
);
```

### Retry Flow

1. **Error Occurrence**: Node execution fails
2. **Classification**: Error is analyzed by `ErrorClassifier`
3. **Retry Decision**: Based on error type and attempt count
4. **Delay Calculation**: Exponential backoff with jitter
5. **Job Rescheduling**: Via Pub/Sub with delivery delay
6. **Retry Execution**: Process repeats until success or max attempts

### Service-specific Error Handling

#### Cloudinary
- Rate limits: 60s delay
- Processing timeouts: 5s delay, server error category

#### OpenAI
- Rate limits: 20s delay
- Model overload (503): 10s delay
- Request timeouts (524): 5s delay

#### Google Drive
- Invalid credentials (401): Immediate retry after token refresh
- Quota exceeded: 60s delay

#### Slack
- Rate limiting: 60s delay
- Platform errors: 5s delay

### Pub/Sub Configuration

```typescript
subscription.setOptions({
  flowControl: {
    maxMessages: env.WORKER_CONCURRENCY,
    allowExcessMessages: false
  },
  ackDeadline: 600  // 10 minutes for processing (including retries)
});
```

> **Note**: Retry policies and dead letter queues are configured at the subscription level in GCP Console or via Terraform, not in the application code. The application-level retry mechanism is handled by the `RetryManager` class with exponential backoff.

## Logging Best Practices

1. **Structured Logging**: All logs are JSON formatted
2. **Context Propagation**: Request ID flows through all operations
3. **Log Levels**:
   - `debug`: Development debugging
   - `info`: Normal operations
   - `warn`: Recoverable issues
   - `error`: Errors requiring attention
   - `fatal`: System failures

4. **Sensitive Data**: Automatic redaction of passwords, tokens, and API keys

## Environment Configuration

```env
# Logging
LOG_LEVEL=info
LOG_FORMAT=json
ERROR_WEBHOOK_URL=https://example.com/webhooks/errors
ENABLE_ERROR_NOTIFICATIONS=false
```

## Performance Considerations

1. **Batch Logging**: Execution logs are batched for performance
2. **Async Operations**: Non-blocking log writes
3. **Log Rotation**: External tools handle log file rotation
4. **Indexing**: Database indexes on timestamp, level, and component

## Monitoring Integration

Future integrations planned:
- Sentry for error tracking
- Prometheus metrics export
- CloudWatch/DataDog integration
- Custom webhook notifications

## Security

1. **No Sensitive Data**: Automatic redaction
2. **Request Sanitization**: Headers and bodies are filtered
3. **Error Details**: Production mode hides internal details
4. **Access Control**: Logs require authentication to access