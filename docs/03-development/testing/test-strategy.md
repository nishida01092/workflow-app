# workflow-app Test Strategy Document

## 1. Overview

This document defines the testing strategy for the workflow-app project. It presents a comprehensive testing approach to ensure quality as an image processing workflow platform and provide reliable service to users.

## 2. Testing Objectives and Goals

### 2.1 Main Objectives
- **Functional Accuracy**: Ensure all image processing functions work according to specifications
- **Performance**: Confirm image processing completion within target time
- **Reliability**: Verify error handling and recovery capabilities
- **Security**: Confirm secure management and safe processing of image data

### 2.2 Coverage Goals
- Unit Tests: 70% or higher
- Integration Tests: 70% or higher
- E2E Tests: 100% coverage of main user scenarios

## 3. Test Levels and Types

### 3.1 Unit Tests

#### Scope
- Individual nodes (image processing, triggers, outputs)
- Utility functions
- Business logic (Use Cases layer in Clean Architecture)

#### Implementation Example
```typescript
// packages/nodes/resize/src/resize.test.ts
describe('ResizeNode', () => {
  it('should resize image to specified dimensions', async () => {
    const node = new ResizeNode();
    const input = await loadTestImage('test.jpg');
    
    const result = await node.process({
      image: input,
      config: { width: 800, height: 600 }
    });
    
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
  });
});
```

### 3.2 Integration Tests

#### Scope
- API endpoints
- Database operations (Drizzle ORM)
- Inter-node communication
- External service integration

#### Implementation Example
```typescript
// apps/api/test/integration/workflow.test.ts
describe('Workflow API', () => {
  it('should create and execute workflow', async () => {
    const workflow = await createWorkflow({
      name: 'Test Workflow',
      nodes: [...],
      edges: [...]
    });
    
    const execution = await executeWorkflow(workflow.id, {
      imageUrl: 'https://example.com/test.jpg'
    });
    
    expect(execution.status).toBe('completed');
  });
});
```

### 3.3 E2E Tests

#### Main Scenarios
1. **EC Site Product Image Processing**
   - Webhook reception → Resize → Compress → Format conversion → Result notification

2. **Social Media Image Preparation**
   - Parallel generation of multiple sizes from single image

3. **Error Handling**
   - Invalid image URL
   - Processing timeout
   - Node configuration errors

#### Implementation
```typescript
// test/e2e/scenarios/ec-site.test.ts
describe('EC Site Product Image Processing Scenario', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });
  
  it('should process product image and return results', async () => {
    // 1. Create workflow
    const workflow = await createECWorkflow();
    
    // 2. Send image via webhook
    const response = await triggerWebhook(workflow.id, {
      imageUrl: testImageUrl,
      metadata: { productId: '123' }
    });
    
    // 3. Wait for completion
    const result = await waitForCompletion(response.jobId);
    
    // 4. Verify results
    expect(result.processedUrl).toBeDefined();
    expect(result.format).toBe('webp');
    expect(result.dimensions).toEqual({ width: 800, height: 800 });
  });
});
```

## 4. Test Environments

### 4.1 Local Development Environment
```yaml
# docker-compose.test.yml
version: '3.8'
services:
  api:
    build: ./apps/api
    environment:
      NODE_ENV: test
      DATABASE_URL: sqlite://test.db
    ports:
      - "3000:3000"
  
    ports:
      - "6379:6379"
  
  worker:
    build: ./apps/worker
    environment:
      NODE_ENV: test
      REDIS_URL: redis://redis:6379
```

### 4.2 CI Environment (GitHub Actions)
```yaml
# .github/workflows/test.yml
name: Test
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
        with:
          version: 10.12.4
      - uses: actions/setup-node@v3
        with:
          node-version: '22.17.0'
          cache: 'pnpm'
      
      - run: pnpm install
      - run: pnpm test:unit
      - run: pnpm test:integration
      - run: pnpm test:e2e
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

### 4.3 Staging Environment
- URL: `staging.workflow-app.app`
- Production-equivalent configuration
- Automatic test data cleanup

## 5. Test Data Management

### 5.1 Test Images
```
test/fixtures/images/
├── valid/
│   ├── small.jpg (100KB)
│   ├── medium.jpg (1MB)
│   ├── large.jpg (5MB)
│   └── formats/
│       ├── test.png
│       ├── test.webp
│       └── test.gif
└── invalid/
    ├── corrupted.jpg
    ├── not-an-image.txt
    └── oversized.jpg (20MB)
```

### 5.2 Mock Services
```typescript
// test/mocks/webhook.ts
export const mockWebhookServer = {
  start: () => {
    return createServer((req, res) => {
      capturedRequests.push(req.body);
      res.writeHead(200);
      res.end('OK');
    });
  },
  getRequests: () => capturedRequests
};
```

## 6. Performance Testing

### 6.1 Target Metrics
| Process | Image Size | Target Time |
|---------|------------|-------------|
| Resize | 1MB | < 1s |
| Compress | 1MB | < 2s |
| Format Conversion | 1MB | < 1.5s |
| Complete Workflow | 1MB | < 5s |

### 6.2 Load Testing
```javascript
// test/performance/load-test.js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 10 },  // Ramp up to 10 users
    { duration: '1m', target: 10 },   // Stay at 10 users
    { duration: '30s', target: 0 },   // Ramp down to 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // 95% under 5s
  },
};

export default function () {
  const payload = {
    imageUrl: 'https://example.com/test.jpg',
  };
  
  const res = http.post(
    'http://localhost:3000/api/webhooks/test-workflow',
    JSON.stringify(payload),
    { headers: { 'Content-Type': 'application/json' } }
  );
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 5s': (r) => r.timings.duration < 5000,
  });
}
```

## 7. Security Testing

### 7.1 Secret Management
```typescript
describe('Environment Variable Validation', () => {
  it('should not include .env file in repository', () => {
    expect(fs.existsSync('.env')).toBe(false);
  });
  
  it('should have required environment variables set', () => {
    const result = envSchema.safeParse(process.env);
    expect(result.success).toBe(true);
  });
});
```

### 7.2 Non-persistent Image Data
```typescript
describe('Image Data Processing', () => {
  it('should remove image data from memory after processing', async () => {
    const initialMemory = process.memoryUsage().heapUsed;
    
    await processLargeImage();
    global.gc(); // Force garbage collection
    
    const finalMemory = process.memoryUsage().heapUsed;
    expect(finalMemory).toBeLessThan(initialMemory + 1000000); // Less than 1MB increase
  });
});
```

## 8. Test Automation and CI/CD

### 8.1 Pre-commit Hooks
```json
// .husky/pre-commit
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

pnpm biome check --apply
pnpm test:unit --changed
```

### 8.2 PR Automated Testing
- Unit test execution
- Integration test execution
- Coverage report generation
- Performance tests (main scenarios)

### 8.3 Pre-deployment Testing
- Full E2E test execution
- Security scanning
- Dependency vulnerability checks

## 9. Test Reporting and Monitoring

### 9.1 Coverage Reports
- Use Vitest's built-in coverage functionality
- Integration with Codecov or Coveralls
- Track coverage changes per PR

### 9.2 Test Execution Time Monitoring
```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    reporters: ['default', 'json'],
    outputFile: './test-results.json',
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['**/node_modules/**', '**/test/**'],
    },
  },
});
```

## 10. Testing Best Practices

### 10.1 Testing Principles
- **Independence**: Each test should not depend on others
- **Reproducibility**: Same conditions always produce same results
- **Speed**: Keep developer feedback loops short
- **Clarity**: Test names clearly describe what is being tested

### 10.2 Test Data
- Use factory patterns
- Thorough cleanup after tests
- Never use production data

### 10.3 Mocking Strategy
- Always mock external services
- Use time travel for time-dependent tests
- Simulate file system in memory

## 11. Troubleshooting

### 11.1 Common Issues
| Issue | Cause | Solution |
|-------|-------|----------|
| Random test failures | Async race conditions | Proper await and timeout settings |
| CI-only failures | Environment-dependent config | Check env vars and mocking |
| Memory leaks | Insufficient cleanup after image processing | Resource cleanup in afterEach |

### 11.2 Debugging Methods
```bash
# Run and debug single test
pnpm test:unit -- --reporter=verbose path/to/test.ts

# Step through test execution
node --inspect-brk ./node_modules/.bin/vitest run
```

## 12. Future Improvement Plans

- Introduction of visual regression testing
- Application of chaos engineering techniques
- AI-powered test case generation
- Implementation of Real User Monitoring (RUM)