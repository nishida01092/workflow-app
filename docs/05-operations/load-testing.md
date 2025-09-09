# Load Testing Guide - workflow-app MVP

## Overview
This guide explains how to run load tests against the workflow-app platform to verify it meets the performance requirements specified in the MVP implementation plan.

## Performance Targets (from MVP spec)
- **Image Processing**: Process 1MB image in < 2 seconds
- **Concurrent Workflows**: Handle 50 simultaneous workflows
- **API Response Time**: < 200ms for CRUD operations
- **Memory Usage**: < 100MB per image processing job
- **Reliability**: 99.9% uptime for webhook endpoint

## Prerequisites

### 1. Install k6
```bash
# macOS
brew install k6

# Linux
sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6

# Windows (using Chocolatey)
choco install k6
```

### 2. Start the Application
```bash
# Start all services
make dev    # Start Docker services
make start  # Start application servers
```

### 3. Verify Services
```bash
# Check API health
curl http://localhost:3100/api/v1/health

# Check Pub/Sub
gcloud pubsub topics list

# Check worker status
curl http://localhost:3100/api/v1/internal/queues/stats
```

## Running Load Tests

### Basic Load Test
```bash
# Run from project root
k6 run tests/k6/load-test.js
```

### With Custom Configuration
```bash
# Specify API URL
k6 run -e API_URL=http://localhost:3100 scripts/load-test.js

# Increase VUs (Virtual Users)
k6 run --vus 100 --duration 5m scripts/load-test.js

# Output results to file
k6 run --out json=results.json scripts/load-test.js
```

### Specific Scenario Tests

#### 1. CRUD Operations Only
```bash
k6 run --scenario crud_operations scripts/load-test.js
```

#### 2. Workflow Execution Only
```bash
k6 run --scenario workflow_execution scripts/load-test.js
```

#### 3. Webhook Stress Test
```bash
# First create a test workflow
WORKFLOW_ID=$(curl -X POST http://localhost:3100/api/v1/workflows \
  -H "Content-Type: application/json" \
  -d @tests/k6/test-workflow.json | jq -r '.id')

# Run stress test
k6 run -e STRESS_WORKFLOW_ID=$WORKFLOW_ID --scenario webhook_stress scripts/load-test.js
```

## Test Scenarios

### Scenario 1: CRUD Operations (2 minutes)
- **Virtual Users**: 10 constant
- **Operations**: Create, Read, Update, Delete workflows
- **Success Criteria**: 95th percentile < 200ms

### Scenario 2: Workflow Execution (5 minutes)
- **Virtual Users**: Ramp up from 0 to 50
- **Operations**: Create workflow, trigger execution, poll status
- **Success Criteria**: 95th percentile < 2000ms

### Scenario 3: Webhook Stress (2 minutes)
- **Request Rate**: 100 requests/second
- **Operations**: Webhook triggers only
- **Success Criteria**: < 1% error rate

## Monitoring During Tests

### 1. Application Metrics
```bash
# Watch API logs
docker logs -f workflow-app-api

# Monitor Pub/Sub
gcloud pubsub subscriptions list

# Check queue stats
watch -n 1 'curl -s http://localhost:3100/api/v1/internal/queues/stats | jq'
```

### 2. System Resources
```bash
# CPU and Memory
htop

# Docker stats
docker stats

# Network connections
netstat -an | grep 3100 | wc -l
```

### 3. Database Performance
```bash
# SQLite lock status
lsof | grep workflow-app.db

# Query performance (if using logging)
tail -f apps/api/logs/sql.log
```

## Interpreting Results

### Key Metrics

#### Response Time
```
http_req_duration..............: avg=142.3ms min=2.1ms med=98.5ms max=2.8s p(90)=289.5ms p(95)=412.3ms
```
- **avg**: Average response time
- **p(95)**: 95% of requests completed within this time
- **max**: Slowest request

#### Request Rate
```
http_reqs......................: 12543 208.234/s
```
- Shows total requests and requests per second

#### Error Rate
```
http_req_failed................: 0.12% ✓ 15 ✗ 12528
```
- Should be < 1% for production readiness

### Success Criteria

✅ **PASS** if:
- CRUD operations p(95) < 200ms
- Workflow execution p(95) < 2000ms
- Error rate < 1%
- No memory leaks (stable memory usage)
- No database locks

❌ **FAIL** if:
- Response times exceed thresholds
- Error rate > 1%
- Memory usage grows unbounded
- System becomes unresponsive

## Bottleneck Identification

### Common Bottlenecks

1. **Database Queries**
   - Enable query logging
   - Look for N+1 queries
   - Check for missing indexes

2. **Image Processing**
   - Monitor Sharp memory usage
   - Check for processing queue backlog
   - Verify worker scaling

3. **Message Queue (Pub/Sub)**
   - Check connection pool size
   - Monitor queue lengths
   - Verify job retry settings

4. **API Server**
   - Check connection limits
   - Monitor garbage collection
   - Verify middleware overhead

## Performance Optimization Tips

### Quick Wins
1. Increase worker concurrency
2. Use batch publishing for Pub/Sub
3. Use connection pooling
4. Add caching for workflows

### Database Optimizations
```sql
-- Add indexes for common queries
CREATE INDEX idx_workflows_status ON workflows(status);
CREATE INDEX idx_executions_workflow_id ON executions(workflow_id);
CREATE INDEX idx_executions_status ON executions(status);
```

### Application Optimizations
```typescript
// Increase worker concurrency
const worker = new Worker('image-processing', processor, {
  concurrency: 10, // Increase from default
  limiter: {
    max: 10,
    duration: 1000,
  },
});

// Batch publish messages
const messages = [];
// ... add commands
await pipeline.exec();
```

## Continuous Load Testing

### GitHub Actions Integration
```yaml
name: Load Test
on:
  schedule:
    - cron: '0 2 * * *' # Daily at 2 AM
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Start services
        run: |
          docker-compose up -d
          sleep 10
      - name: Run load test
        uses: k6io/action@v0.1
        with:
          filename: tests/k6/load-test.js
      - name: Upload results
        uses: actions/upload-artifact@v3
        with:
          name: load-test-results
          path: load-test-results.json
```

## Troubleshooting

### Test Failures

#### "Connection refused"
```bash
# Check if services are running
docker-compose ps
make start

# Verify ports
netstat -an | grep LISTEN | grep -E '3100|6379'
```

#### "Too many open files"
```bash
# Increase ulimit
ulimit -n 4096

# For permanent change, edit /etc/security/limits.conf
```

#### "Out of memory"
```bash
# Check Docker memory limits
docker system df
docker system prune

# Increase Docker memory allocation
```

## Next Steps

1. **Baseline Testing**: Run tests on current implementation
2. **Optimization**: Apply performance improvements
3. **Regression Testing**: Include in CI/CD pipeline
4. **Monitoring**: Set up production monitoring
5. **Capacity Planning**: Use results for infrastructure sizing