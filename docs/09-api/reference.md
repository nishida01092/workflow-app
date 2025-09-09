# API Reference

Complete REST API endpoint documentation for the workflow-app platform.

## Base URL

```
Production: https://api.workflow-app.app
Development: http://localhost:3100
```

## Authentication

The workflow-app API supports two authentication methods:

### API Key Authentication
Include your API key in the request header:
```
X-API-Key: your-api-key
```

### Bearer Token Authentication
Include your JWT token in the Authorization header:
```
Authorization: Bearer your-jwt-token
```

## Endpoints

### Workflows

#### List Workflows
```http
GET /api/v1/workflows
```

Query Parameters:
- `page` (integer): Page number (default: 1)
- `limit` (integer): Items per page (default: 20, max: 100)
- `sort` (string): Sort field (e.g., `createdAt`, `-name`)
- `filter` (object): Filter criteria

Response:
```json
{
  "data": [
    {
      "id": "wf_123",
      "name": "Image Processing Workflow",
      "description": "Resize and optimize images",
      "status": "active",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "pages": 5
    }
  }
}
```

#### Create Workflow
```http
POST /api/v1/workflows
```

Request Body:
```json
{
  "name": "My Workflow",
  "description": "Process images",
  "nodes": [
    {
      "id": "node_1",
      "type": "resize",
      "config": {
        "width": 800,
        "height": 600
      }
    }
  ],
  "edges": [
    {
      "source": "trigger",
      "target": "node_1"
    }
  ]
}
```

Response:
```json
{
  "data": {
    "id": "wf_456",
    "name": "My Workflow",
    "status": "active",
    "webhookUrl": "https://api.workflow-app.app/webhooks/wf_456",
    "webhookSecret": "whsec_abc123..."
  }
}
```

#### Get Workflow
```http
GET /api/v1/workflows/{id}
```

Path Parameters:
- `id` (string): Workflow ID

Response:
```json
{
  "data": {
    "id": "wf_123",
    "name": "Image Processing Workflow",
    "description": "Resize and optimize images",
    "nodes": [...],
    "edges": [...],
    "status": "active",
    "webhookUrl": "https://api.workflow-app.app/webhooks/wf_123",
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Update Workflow
```http
PUT /api/v1/workflows/{id}
```

Path Parameters:
- `id` (string): Workflow ID

Request Body:
```json
{
  "name": "Updated Workflow",
  "description": "Updated description",
  "nodes": [...],
  "edges": [...]
}
```

Response:
```json
{
  "data": {
    "id": "wf_123",
    "name": "Updated Workflow",
    "status": "active",
    "updatedAt": "2024-01-02T00:00:00Z"
  }
}
```

#### Delete Workflow
```http
DELETE /api/v1/workflows/{id}
```

Path Parameters:
- `id` (string): Workflow ID

Response:
```json
{
  "data": {
    "message": "Workflow deleted successfully"
  }
}
```

### Executions

#### Execute Workflow
```http
POST /api/v1/workflows/{id}/execute
```

Path Parameters:
- `id` (string): Workflow ID

Request Body:
```json
{
  "inputs": {
    "imageUrl": "https://example.com/image.jpg",
    "metadata": {
      "source": "api"
    }
  }
}
```

Response:
```json
{
  "data": {
    "executionId": "exec_789",
    "workflowId": "wf_123",
    "status": "queued",
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

#### List Executions
```http
GET /api/v1/executions
```

Query Parameters:
- `workflowId` (string): Filter by workflow ID
- `status` (string): Filter by status (`queued`, `processing`, `completed`, `failed`)
- `page` (integer): Page number
- `limit` (integer): Items per page

Response:
```json
{
  "data": [
    {
      "id": "exec_789",
      "workflowId": "wf_123",
      "status": "completed",
      "startedAt": "2024-01-01T00:00:00Z",
      "completedAt": "2024-01-01T00:00:30Z",
      "results": {
        "processedImages": [
          {
            "url": "https://cdn.workflow-app.app/processed/image.jpg",
            "size": 102400,
            "dimensions": {
              "width": 800,
              "height": 600
            }
          }
        ]
      }
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50
    }
  }
}
```

#### Get Execution Status
```http
GET /api/v1/executions/{id}
```

Path Parameters:
- `id` (string): Execution ID

Response:
```json
{
  "data": {
    "id": "exec_789",
    "workflowId": "wf_123",
    "status": "processing",
    "progress": {
      "current": 3,
      "total": 5,
      "percentage": 60
    },
    "currentNode": "resize",
    "startedAt": "2024-01-01T00:00:00Z",
    "logs": [
      {
        "timestamp": "2024-01-01T00:00:01Z",
        "level": "info",
        "message": "Starting workflow execution"
      },
      {
        "timestamp": "2024-01-01T00:00:05Z",
        "level": "info",
        "message": "Processing resize node"
      }
    ]
  }
}
```

#### Cancel Execution
```http
DELETE /api/v1/executions/{id}
```

Path Parameters:
- `id` (string): Execution ID

Response:
```json
{
  "data": {
    "id": "exec_789",
    "status": "cancelled",
    "message": "Execution cancelled successfully"
  }
}
```

### Nodes

#### List Available Nodes
```http
GET /api/v1/nodes
```

Response:
```json
{
  "data": [
    {
      "type": "resize",
      "name": "Resize Image",
      "category": "transform",
      "description": "Resize images to specified dimensions",
      "inputs": [
        {
          "name": "image",
          "type": "image",
          "required": true
        }
      ],
      "outputs": [
        {
          "name": "image",
          "type": "image"
        }
      ],
      "configSchema": {
        "type": "object",
        "properties": {
          "width": {
            "type": "integer",
            "minimum": 1,
            "maximum": 10000
          },
          "height": {
            "type": "integer",
            "minimum": 1,
            "maximum": 10000
          },
          "fit": {
            "type": "string",
            "enum": ["cover", "contain", "fill", "inside", "outside"]
          }
        }
      }
    }
  ]
}
```

#### Get Node Specification
```http
GET /api/v1/nodes/{type}
```

Path Parameters:
- `type` (string): Node type (e.g., `resize`, `compress`, `watermark`)

Response:
```json
{
  "data": {
    "type": "resize",
    "name": "Resize Image",
    "version": "1.0.0",
    "category": "transform",
    "description": "Resize images to specified dimensions",
    "documentation": "https://docs.workflow-app.app/nodes/resize",
    "inputs": [...],
    "outputs": [...],
    "configSchema": {...},
    "examples": [
      {
        "name": "Thumbnail generation",
        "config": {
          "width": 150,
          "height": 150,
          "fit": "cover"
        }
      }
    ]
  }
}
```

### Webhooks

#### Webhook Trigger
```http
POST /webhooks/{workflowId}
```

Headers:
- `X-Webhook-Secret` (string): Webhook secret for authentication

Request Body:
```json
{
  "imageUrl": "https://example.com/image.jpg",
  "metadata": {
    "source": "webhook",
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

Response:
```json
{
  "data": {
    "executionId": "exec_999",
    "status": "queued",
    "message": "Workflow execution started"
  }
}
```

### Assets

#### Upload Asset
```http
POST /api/v1/assets/upload
```

Request (multipart/form-data):
- `file` (file): Image file to upload
- `metadata` (json): Optional metadata

Response:
```json
{
  "data": {
    "id": "asset_123",
    "url": "https://cdn.workflow-app.app/assets/asset_123.jpg",
    "size": 512000,
    "mimeType": "image/jpeg",
    "dimensions": {
      "width": 1920,
      "height": 1080
    },
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

#### Get Asset
```http
GET /api/v1/assets/{id}
```

Path Parameters:
- `id` (string): Asset ID

Response:
```json
{
  "data": {
    "id": "asset_123",
    "url": "https://cdn.workflow-app.app/assets/asset_123.jpg",
    "size": 512000,
    "mimeType": "image/jpeg",
    "metadata": {
      "uploadedBy": "user_456",
      "tags": ["product", "thumbnail"]
    }
  }
}
```

#### Delete Asset
```http
DELETE /api/v1/assets/{id}
```

Path Parameters:
- `id` (string): Asset ID

Response:
```json
{
  "data": {
    "message": "Asset deleted successfully"
  }
}
```

### Health Check

#### System Health
```http
GET /health
```

Response:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "services": {
    "database": "healthy",
    "storage": "healthy",
    "queue": "healthy"
  },
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## Error Responses

All error responses follow a consistent format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      "field": "Additional context"
    }
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Invalid request data |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource conflict |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Internal server error |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily unavailable |

## Rate Limiting

API requests are rate limited based on your plan:

| Plan | Requests/Hour | Burst Rate |
|------|--------------|------------|
| Free | 100 | 10/min |
| Basic | 1,000 | 100/min |
| Pro | 10,000 | 1,000/min |
| Enterprise | Unlimited | Custom |

Rate limit information is included in response headers:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1609459200
```

## Pagination

List endpoints support pagination through query parameters:

- `page`: Page number (starts at 1)
- `limit`: Number of items per page (max 100)

Paginated responses include metadata:
```json
{
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "pages": 5
    }
  },
  "links": {
    "first": "...",
    "prev": "...",
    "next": "...",
    "last": "..."
  }
}
```

## Versioning

The API version is included in the URL path (`/api/v1/`). Breaking changes will result in a new API version.

Deprecated features include a `Deprecation` header with sunset date:
```
Deprecation: true
Sunset: Sat, 31 Dec 2024 23:59:59 GMT
```