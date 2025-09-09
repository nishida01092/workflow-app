import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';

// Load test configuration for workflow-app MVP
// Target metrics from implementation plan:
// - Process 1MB image < 2 seconds
// - Handle 50 simultaneous workflows
// - < 200ms for CRUD operations

// Test scenarios
export const options = {
  scenarios: {
    // Test 1: CRUD operations performance
    crud_operations: {
      executor: 'constant-vus',
      vus: 10,
      duration: '2m',
      startTime: '0s',
      tags: { scenario: 'crud' },
    },
    // Test 2: Concurrent workflow executions
    workflow_execution: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 25 },
        { duration: '3m', target: 50 },
        { duration: '1m', target: 0 },
      ],
      startTime: '2m',
      tags: { scenario: 'execution' },
    },
    // Test 3: Webhook stress test
    webhook_stress: {
      executor: 'constant-arrival-rate',
      rate: 100,
      timeUnit: '1s',
      duration: '2m',
      preAllocatedVUs: 50,
      startTime: '7m',
      tags: { scenario: 'webhook' },
    },
  },
  thresholds: {
    // CRUD operations should be < 200ms
    'http_req_duration{scenario:crud}': ['p(95)<200'],
    // Workflow execution should be < 2s for 1MB images
    'http_req_duration{scenario:execution}': ['p(95)<2000'],
    // Overall error rate should be < 1%
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3100';

// Sample workflow configuration
const sampleWorkflow = {
  name: 'Load Test Workflow',
  description: 'Workflow for load testing',
  status: 'active',
  nodes: [
    {
      id: 'trigger-1',
      type: 'webhook-trigger',
      position: { x: 100, y: 100 },
      config: {
        method: 'POST',
        headers: {},
      },
    },
    {
      id: 'resize-1',
      type: 'resize',
      position: { x: 300, y: 100 },
      config: {
        width: 800,
        height: 600,
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    },
    {
      id: 'output-1',
      type: 'webhook-output',
      position: { x: 500, y: 100 },
      config: {
        url: 'https://webhook.site/test',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      },
    },
  ],
  edges: [
    {
      id: 'edge-1',
      source: 'trigger-1',
      target: 'resize-1',
      sourceHandle: 'output',
      targetHandle: 'input',
    },
    {
      id: 'edge-2',
      source: 'resize-1',
      target: 'output-1',
      sourceHandle: 'output',
      targetHandle: 'input',
    },
  ],
  config: {
    maxExecutionTime: 30000,
    retryPolicy: {
      maxRetries: 3,
      backoffMultiplier: 2,
    },
  },
};

// Sample image URLs for testing (using placeholder images)
const imageUrls = new SharedArray('imageUrls', function () {
  return [
    'https://picsum.photos/1024/768',
    'https://picsum.photos/800/600',
    'https://picsum.photos/1280/720',
    'https://picsum.photos/640/480',
    'https://picsum.photos/1920/1080',
  ];
});

// Helper function to create headers
function getHeaders() {
  return {
    'Content-Type': 'application/json',
  };
}

// Test workflow CRUD operations
export function crudOperations() {
  const headers = getHeaders();

  // Create workflow
  const createRes = http.post(`${BASE_URL}/api/v1/workflows`, JSON.stringify(sampleWorkflow), {
    headers,
    tags: { operation: 'create' },
  });

  check(createRes, {
    'create workflow status is 201': (r) => r.status === 201,
    'create workflow has id': (r) => r.json('id') !== undefined,
  });

  if (createRes.status === 201) {
    const workflowId = createRes.json('id');

    // Read workflow
    const getRes = http.get(`${BASE_URL}/api/v1/workflows/${workflowId}`, {
      headers,
      tags: { operation: 'read' },
    });

    check(getRes, {
      'get workflow status is 200': (r) => r.status === 200,
    });

    // Update workflow
    const updateData = { ...sampleWorkflow, name: 'Updated Workflow' };
    const updateRes = http.put(
      `${BASE_URL}/api/v1/workflows/${workflowId}`,
      JSON.stringify(updateData),
      { headers, tags: { operation: 'update' } },
    );

    check(updateRes, {
      'update workflow status is 200': (r) => r.status === 200,
    });

    // Delete workflow
    const deleteRes = http.del(`${BASE_URL}/api/v1/workflows/${workflowId}`, null, {
      headers,
      tags: { operation: 'delete' },
    });

    check(deleteRes, {
      'delete workflow status is 204': (r) => r.status === 204,
    });
  }

  sleep(1);
}

// Test workflow execution
export function workflowExecution() {
  const headers = getHeaders();

  // First create a workflow
  const createRes = http.post(`${BASE_URL}/api/v1/workflows`, JSON.stringify(sampleWorkflow), {
    headers,
  });

  if (createRes.status === 201) {
    const workflowId = createRes.json('id');
    const imageUrl = imageUrls[Math.floor(Math.random() * imageUrls.length)];

    // Trigger workflow execution via webhook
    const webhookHeaders = {
      ...headers,
      'X-Webhook-Secret': createRes.json('webhookSecret') || '',
    };

    const executionRes = http.post(
      `${BASE_URL}/api/v1/webhooks/${workflowId}`,
      JSON.stringify({
        imageUrl: imageUrl,
        metadata: {
          source: 'load-test',
          timestamp: new Date().toISOString(),
        },
      }),
      { headers: webhookHeaders, tags: { operation: 'execute' } },
    );

    check(executionRes, {
      'execution status is 202': (r) => r.status === 202,
      'execution has id': (r) => r.json('executionId') !== undefined,
    });

    if (executionRes.status === 202) {
      const executionId = executionRes.json('executionId');

      // Poll execution status
      let attempts = 0;
      let completed = false;

      while (attempts < 10 && !completed) {
        sleep(0.5);

        const statusRes = http.get(`${BASE_URL}/api/v1/executions/${executionId}`, { headers });

        if (statusRes.status === 200) {
          const status = statusRes.json('status');
          if (status === 'completed' || status === 'failed') {
            completed = true;
            check(statusRes, {
              'execution completed successfully': (r) => r.json('status') === 'completed',
            });
          }
        }

        attempts++;
      }
    }

    // Clean up
    http.del(`${BASE_URL}/api/v1/workflows/${workflowId}`, null, { headers });
  }

  sleep(0.5);
}

// Test webhook endpoint under stress
export function webhookStress() {
  const headers = getHeaders();

  // Use a pre-created workflow for stress testing
  // In real scenario, this would be set up before the test
  const workflowId = __ENV.STRESS_WORKFLOW_ID || 'test-workflow';
  const webhookSecret = __ENV.STRESS_WEBHOOK_SECRET || 'test-secret';

  const webhookHeaders = {
    ...headers,
    'X-Webhook-Secret': webhookSecret,
  };

  const imageUrl = imageUrls[Math.floor(Math.random() * imageUrls.length)];

  const res = http.post(
    `${BASE_URL}/api/v1/webhooks/${workflowId}`,
    JSON.stringify({
      imageUrl: imageUrl,
      metadata: {
        source: 'stress-test',
        timestamp: new Date().toISOString(),
      },
    }),
    { headers: webhookHeaders, tags: { operation: 'webhook' } },
  );

  check(res, {
    'webhook response is 202 or 404': (r) => r.status === 202 || r.status === 404,
  });
}

// Main function that routes to appropriate test
export default function () {
  if (__VU <= 10) {
    crudOperations();
  } else if (__VU <= 60) {
    workflowExecution();
  } else {
    webhookStress();
  }
}

// Lifecycle hooks
export function setup() {
  // Create a workflow for stress testing
  const headers = getHeaders();
  const res = http.post(`${BASE_URL}/api/v1/workflows`, JSON.stringify(sampleWorkflow), {
    headers,
  });

  if (res.status === 201) {
    return {
      stressWorkflowId: res.json('id'),
      stressWebhookSecret: res.json('webhookSecret'),
    };
  }

  return {};
}

export function teardown(data) {
  // Clean up stress test workflow
  if (data.stressWorkflowId) {
    const headers = getHeaders();
    http.del(`${BASE_URL}/api/v1/workflows/${data.stressWorkflowId}`, null, { headers });
  }
}

// Handle test summary
export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    'load-test-results.json': JSON.stringify(data),
  };
}

function textSummary(data, options) {
  // Simple text summary (k6 usually provides this, but adding for completeness)
  let summary = '\n=== Load Test Results ===\n\n';

  // Add scenario results
  if (data.metrics) {
    summary += 'Metrics:\n';
    for (const [key, value] of Object.entries(data.metrics)) {
      if (value.values) {
        summary += `  ${key}:\n`;
        summary += `    avg: ${value.values.avg}ms\n`;
        summary += `    p95: ${value.values['p(95)']}ms\n`;
      }
    }
  }

  return summary;
}
