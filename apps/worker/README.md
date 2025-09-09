# Worker Service

Background job processor for executing image processing workflows.

## Overview

The Worker service processes workflow execution jobs from Google Cloud Pub/Sub, executing image processing pipelines using Sharp and custom node packages.

## Architecture

### Components
- **Job Processor** - Main worker process handling Pub/Sub messages
- **Node Executor** - Executes individual processing nodes
- **Pipeline Manager** - Orchestrates workflow execution
- **Storage Handler** - Manages Google Cloud Storage operations

## Setup

### Environment Variables
```bash
cp .env.example .env
# Configure the following:
# - DATABASE_URL - PostgreSQL connection string
# - GCP_PROJECT_ID - Google Cloud project ID
# - PUBSUB_SUBSCRIPTION - Pub/Sub subscription name
# - GCS_BUCKET - Cloud Storage bucket name
```

### Local Development
```bash
# Install dependencies
pnpm install

# Start worker in development mode
pnpm dev

# Build for production
pnpm build

# Start production worker
pnpm start
```

## Job Processing

### Message Format
```json
{
  "executionId": "uuid",
  "workflowId": "uuid",
  "inputFile": "gs://bucket/path/to/input.jpg",
  "parameters": {
    "node1": { "width": 800, "height": 600 },
    "node2": { "quality": 85 }
  }
}
```

### Processing Flow
1. Receive message from Pub/Sub
2. Download input file from Cloud Storage
3. Execute workflow nodes in sequence
4. Upload results to Cloud Storage
5. Update execution status in database
6. Acknowledge message

## Node Execution

### Available Nodes
- **Resize** - Image resizing with Sharp
- **Rotate** - Image rotation
- **Crop** - Image cropping
- **Filter** - Apply filters (blur, sharpen, etc.)
- **Format** - Convert image formats
- **Composite** - Combine multiple images

### Custom Node Development
```typescript
// packages/nodes/custom-node/index.ts
export class CustomNode implements ProcessingNode {
  async execute(input: Buffer, params: any): Promise<Buffer> {
    // Implementation
    return processedBuffer;
  }
}
```

## Error Handling

### Retry Strategy
- Automatic retry with exponential backoff
- Max retries: 3
- Dead letter queue for failed jobs

### Error Types
- **ValidationError** - Invalid input parameters
- **ProcessingError** - Node execution failure
- **StorageError** - Cloud Storage operation failure
- **TimeoutError** - Execution timeout exceeded

## Monitoring

### Logging
```typescript
// Structured logging with context
logger.info('Processing job', {
  executionId,
  workflowId,
  nodeId,
  duration: Date.now() - startTime
});
```

### Metrics
- Job processing rate
- Average execution time
- Error rate by type
- Queue depth

## Performance

### Optimization Strategies
- Parallel node execution where possible
- Image caching for repeated operations
- Streaming for large files
- Connection pooling for database

### Resource Limits
- Max execution time: 540 seconds (Cloud Run limit)
- Max memory: 2GB per instance
- Max file size: 100MB

## Testing

### Unit Tests
```bash
# Run all tests
pnpm test

# Run specific test
pnpm test worker.test.ts
```

### Integration Tests
```bash
# Requires local PostgreSQL and emulator
pnpm test:integration
```

## Deployment

### Docker Build
```bash
# Build image
docker build -f Dockerfile -t workflow-app-worker .

# Run locally
docker run -e DATABASE_URL=... workflow-app-worker
```

### Cloud Run Deployment
```bash
# Deploy to Cloud Run
gcloud run deploy worker \
  --image gcr.io/project/workflow-app-worker \
  --platform managed \
  --region us-central1 \
  --no-allow-unauthenticated
```

## Scaling

### Auto-scaling Configuration
- Min instances: 1
- Max instances: 100
- Target CPU utilization: 60%
- Max concurrent requests: 1 (one job per instance)

### Manual Scaling
```bash
# Scale to specific instance count
gcloud run services update worker --min-instances=5
```