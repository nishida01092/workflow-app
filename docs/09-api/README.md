# API Documentation

Complete API reference and integration guides for the workflow-app platform.

## 📚 Contents

- **[API Reference](reference.md)** - Complete REST API endpoint documentation
- **[API Key Management](key-management.md)** - Authentication and API key handling

## 🚀 Quick Start

### Base URL
```
Production: https://api.workflow-app.app
Development: http://localhost:3100
```

### Authentication

```bash
# API Key in header
curl -H "X-API-Key: your-api-key" \
  https://api.workflow-app.app/api/v1/workflows

# Bearer token
curl -H "Authorization: Bearer your-jwt-token" \
  https://api.workflow-app.app/api/v1/workflows
```

## 📋 API Overview

### Core Resources

#### Workflows
- `GET /api/v1/workflows` - List workflows
- `POST /api/v1/workflows` - Create workflow
- `GET /api/v1/workflows/{id}` - Get workflow
- `PUT /api/v1/workflows/{id}` - Update workflow
- `DELETE /api/v1/workflows/{id}` - Delete workflow

#### Executions
- `POST /api/v1/workflows/{id}/execute` - Execute workflow
- `GET /api/v1/executions` - List executions
- `GET /api/v1/executions/{id}` - Get execution status
- `DELETE /api/v1/executions/{id}` - Cancel execution

#### Nodes
- `GET /api/v1/nodes` - List available nodes
- `GET /api/v1/nodes/{type}` - Get node specification
- `GET /api/v1/nodes/{type}/schema` - Get configuration schema

#### Assets
- `POST /api/v1/assets/upload` - Upload asset
- `GET /api/v1/assets/{id}` - Get asset
- `DELETE /api/v1/assets/{id}` - Delete asset

## 🔐 Authentication

### API Key Authentication

```javascript
const headers = {
  'X-API-Key': 'sk_live_abc123...',
  'Content-Type': 'application/json'
};

fetch('https://api.workflow-app.app/api/v1/workflows', { headers })
  .then(res => res.json())
  .then(data => console.log(data));
```

### JWT Authentication

```javascript
// Login to get token
const response = await fetch('/api/v1/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});

const { token } = await response.json();

// Use token for requests
const headers = {
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json'
};
```

## 📝 Request/Response Format

### Request Structure

```json
{
  "data": {
    "type": "workflow",
    "attributes": {
      "name": "My Workflow",
      "description": "Process images"
    }
  }
}
```

### Response Structure

```json
{
  "data": {
    "id": "wf_123",
    "type": "workflow",
    "attributes": {
      "name": "My Workflow",
      "description": "Process images",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  },
  "meta": {
    "version": "1.0.0",
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

### Error Response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid workflow configuration",
    "details": [
      {
        "field": "nodes[0].config.width",
        "message": "Width must be a positive integer"
      }
    ]
  }
}
```

## 🔄 Pagination

### Query Parameters
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20, max: 100)
- `sort` - Sort field (e.g., `createdAt`, `-name`)
- `filter` - Filter expression

### Example
```bash
GET /api/v1/workflows?page=2&limit=50&sort=-createdAt
```

### Response
```json
{
  "data": [...],
  "meta": {
    "pagination": {
      "page": 2,
      "limit": 50,
      "total": 234,
      "pages": 5
    }
  },
  "links": {
    "first": "/api/v1/workflows?page=1&limit=50",
    "prev": "/api/v1/workflows?page=1&limit=50",
    "next": "/api/v1/workflows?page=3&limit=50",
    "last": "/api/v1/workflows?page=5&limit=50"
  }
}
```

## 🔍 Filtering & Searching

### Filter Syntax
```
GET /api/v1/workflows?filter[status]=active&filter[createdAt][gte]=2024-01-01
```

### Search
```
GET /api/v1/workflows?search=image+processing
```

### Advanced Queries
```javascript
// Complex filter
const params = new URLSearchParams({
  'filter[status]': 'active',
  'filter[tags][contains]': 'image',
  'filter[createdAt][gte]': '2024-01-01',
  'sort': '-updatedAt',
  'limit': 50
});

fetch(`/api/v1/workflows?${params}`);
```

## 🚦 Rate Limiting

### Headers
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1609459200
```

### Limits
| Plan | Requests/Hour | Burst |
|------|--------------|-------|
| Free | 100 | 10/min |
| Basic | 1,000 | 100/min |
| Pro | 10,000 | 1,000/min |
| Enterprise | Unlimited | Custom |

## 🔄 Webhooks

### Webhook Events
- `workflow.created`
- `workflow.updated`
- `workflow.deleted`
- `execution.started`
- `execution.completed`
- `execution.failed`

### Webhook Payload
```json
{
  "event": "execution.completed",
  "timestamp": "2024-01-01T00:00:00Z",
  "data": {
    "executionId": "exec_123",
    "workflowId": "wf_456",
    "status": "completed",
    "results": {...}
  }
}
```

### Webhook Security
```javascript
// Verify webhook signature
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  
  return `sha256=${hash}` === signature;
}
```

## 📦 SDKs

### JavaScript/TypeScript
```bash
npm install @workflow-app/sdk
```

```javascript
import { Workflow AppClient } from '@workflow-app/sdk';

const client = new Workflow AppClient({
  apiKey: 'sk_live_...'
});

const workflows = await client.workflows.list();
const result = await client.workflows.execute('wf_123', {
  inputs: { imageUrl: 'https://...' }
});
```

### Python
```bash
pip install workflow-app-sdk
```

```python
from workflow-app import Client

client = Client(api_key='sk_live_...')

workflows = client.workflows.list()
result = client.workflows.execute('wf_123', {
    'inputs': {'imageUrl': 'https://...'}
})
```

## 🧪 Testing

### Test Environment
```
Base URL: https://api-test.workflow-app.app
Test API Key: sk_test_...
```

### Postman Collection
Download our [Postman Collection](https://www.postman.com/workflow-app/workspace/workflow-app-api)

### cURL Examples
```bash
# List workflows
curl https://api.workflow-app.app/api/v1/workflows \
  -H "X-API-Key: sk_live_..."

# Create workflow
curl -X POST https://api.workflow-app.app/api/v1/workflows \
  -H "X-API-Key: sk_live_..." \
  -H "Content-Type: application/json" \
  -d '{"name": "My Workflow"}'

# Execute workflow
curl -X POST https://api.workflow-app.app/api/v1/workflows/wf_123/execute \
  -H "X-API-Key: sk_live_..." \
  -H "Content-Type: application/json" \
  -d '{"inputs": {"imageUrl": "https://..."}}'
```

## 📊 API Status

### Health Check
```
GET /health
```

Response:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

### Status Page
Visit [status.workflow-app.app](https://status.workflow-app.app) for real-time API status.

## 🔄 Versioning

### Version Header
```
API-Version: 2024-01-01
```

### Deprecation Notice
Deprecated endpoints include:
```
Sunset: Sat, 31 Dec 2024 23:59:59 GMT
Deprecation: true
Link: <https://docs.workflow-app.app/migrations/v2>; rel="deprecation"
```

## 🆘 Support

### Resources
- [API Reference](reference.md)
- [OpenAPI Spec](https://api.workflow-app.app/openapi.json)
- [Status Page](https://status.workflow-app.app)
- [Support](mailto:support@workflow-app.app)

### Error Codes
| Code | Description |
|------|-------------|
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 429 | Rate Limited |
| 500 | Internal Error |
| 503 | Service Unavailable |

---

For detailed endpoint documentation, see the [API Reference](reference.md).