import { test, expect } from '@playwright/test';

test.describe('API Integration and End-to-End Workflow', () => {
  let workflowId: string;
  let webhookToken: string;
  let testImageUrl: string;

  test.beforeAll(async ({ request }) => {
    // Create a complete workflow for testing
    const workflowResponse = await request.post('/api/v1/workflows', {
      data: {
        name: 'Complete E2E Test Workflow',
        description: 'Full integration test workflow',
        nodes: [
          {
            id: 'trigger-1',
            type: 'webhook-trigger',
            position: { x: 100, y: 100 },
            config: {
              authentication: true,
            },
          },
          {
            id: 'resize-1',
            type: 'resize',
            position: { x: 300, y: 100 },
            config: {
              width: 1200,
              height: 800,
              fit: 'contain',
              withoutEnlargement: true,
            },
          },
          {
            id: 'format-1',
            type: 'format-convert',
            position: { x: 500, y: 100 },
            config: {
              format: 'webp',
              quality: 85,
            },
          },
          {
            id: 'compress-1',
            type: 'compress',
            position: { x: 700, y: 100 },
            config: {
              quality: 90,
              progressive: true,
            },
          },
          {
            id: 'output-1',
            type: 'webhook-output',
            position: { x: 900, y: 100 },
            config: {
              webhookUrl: process.env.TEST_WEBHOOK_RECEIVER || 'https://webhook.site/test',
              includeMetadata: true,
            },
          },
        ],
        edges: [
          { id: 'e1', source: 'trigger-1', target: 'resize-1' },
          { id: 'e2', source: 'resize-1', target: 'format-1' },
          { id: 'e3', source: 'format-1', target: 'compress-1' },
          { id: 'e4', source: 'compress-1', target: 'output-1' },
        ],
      },
    });

    const workflowData = await workflowResponse.json();
    workflowId = workflowData.workflow.id;

    // Activate the workflow
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });

    // Generate webhook token
    const tokenResponse = await request.post(`/api/v1/workflows/${workflowId}/token`);
    const tokenData = await tokenResponse.json();
    webhookToken = tokenData.token;

    // Use a test image URL
    testImageUrl = 'https://images.unsplash.com/photo-1481349518771-20055b2a7b24?w=1000';
  });

  test('should successfully process image through complete workflow', async ({ request }) => {
    // Trigger the workflow with an image
    const triggerResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
        'Content-Type': 'application/json',
      },
      data: {
        imageUrl: testImageUrl,
        metadata: {
          source: 'e2e-test',
          timestamp: new Date().toISOString(),
        },
      },
    });

    expect(triggerResponse.ok()).toBeTruthy();
    const triggerData = await triggerResponse.json();
    expect(triggerData).toHaveProperty('executionId');
    expect(triggerData).toHaveProperty('status', 'queued');

    const executionId = triggerData.executionId;

    // Poll for execution completion
    let execution;
    let attempts = 0;
    const maxAttempts = 30; // 30 seconds timeout

    while (attempts < maxAttempts) {
      const statusResponse = await request.get(`/api/v1/executions/${executionId}`);
      execution = await statusResponse.json();

      if (execution.status === 'completed' || execution.status === 'failed') {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
      attempts++;
    }

    // Verify execution completed successfully
    expect(execution.status).toBe('completed');
    expect(execution.steps).toHaveLength(5);

    // Verify each step completed
    execution.steps.forEach((step: any) => {
      expect(step.status).toBe('completed');
      expect(step.error).toBeUndefined();
    });

    // Verify output contains processed image data
    const outputStep = execution.steps.find((s: any) => s.nodeId === 'output-1');
    expect(outputStep.output).toHaveProperty('success', true);
  });

  test('should handle webhook authentication correctly', async ({ request }) => {
    // Test without token
    const unauthorizedResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: testImageUrl,
      },
    });

    expect(unauthorizedResponse.status()).toBe(401);
    const errorData = await unauthorizedResponse.json();
    expect(errorData).toHaveProperty('error', 'Unauthorized');

    // Test with invalid token
    const invalidTokenResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: 'Bearer invalid-token',
      },
      data: {
        imageUrl: testImageUrl,
      },
    });

    expect(invalidTokenResponse.status()).toBe(401);
  });

  test('should validate input data and handle errors gracefully', async ({ request }) => {
    // Test with missing image URL
    const missingUrlResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
      },
      data: {
        metadata: { test: true },
      },
    });

    expect(missingUrlResponse.status()).toBe(400);
    const missingUrlError = await missingUrlResponse.json();
    expect(missingUrlError).toHaveProperty('error');
    expect(missingUrlError.error).toContain('imageUrl');

    // Test with invalid image URL
    const invalidUrlResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
      },
      data: {
        imageUrl: 'not-a-valid-url',
      },
    });

    expect(invalidUrlResponse.status()).toBe(400);
    const invalidUrlError = await invalidUrlResponse.json();
    expect(invalidUrlError).toHaveProperty('error');
  });

  test('should handle concurrent workflow executions', async ({ request }) => {
    const concurrentRequests = 5;
    const promises = [];

    // Send multiple concurrent requests
    for (let i = 0; i < concurrentRequests; i++) {
      const promise = request.post(`/api/v1/webhooks/${workflowId}`, {
        headers: {
          Authorization: `Bearer ${webhookToken}`,
        },
        data: {
          imageUrl: testImageUrl,
          metadata: { requestIndex: i },
        },
      });
      promises.push(promise);
    }

    const responses = await Promise.all(promises);
    const executionIds: string[] = [];

    // Verify all requests were accepted
    for (const response of responses) {
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data).toHaveProperty('executionId');
      executionIds.push(data.executionId);
    }

    // Verify all execution IDs are unique
    expect(new Set(executionIds).size).toBe(concurrentRequests);

    // Wait for all executions to complete
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Check that all executions completed
    for (const executionId of executionIds) {
      const statusResponse = await request.get(`/api/v1/executions/${executionId}`);
      const execution = await statusResponse.json();
      expect(['completed', 'processing']).toContain(execution.status);
    }
  });

  test('should enforce rate limiting on webhook endpoint', async ({ request }) => {
    const rateLimitRequests = 15; // Assuming rate limit is 10 requests per minute
    const promises = [];

    // Send requests rapidly
    for (let i = 0; i < rateLimitRequests; i++) {
      const promise = request.post(`/api/v1/webhooks/${workflowId}`, {
        headers: {
          Authorization: `Bearer ${webhookToken}`,
        },
        data: {
          imageUrl: testImageUrl,
        },
      });
      promises.push(promise);
    }

    const responses = await Promise.all(promises);

    // Count successful and rate-limited responses
    let successCount = 0;
    let rateLimitedCount = 0;

    for (const response of responses) {
      if (response.ok()) {
        successCount++;
      } else if (response.status() === 429) {
        rateLimitedCount++;
        const headers = response.headers();
        expect(headers).toHaveProperty('x-ratelimit-limit');
        expect(headers).toHaveProperty('x-ratelimit-remaining');
        expect(headers).toHaveProperty('x-ratelimit-reset');
      }
    }

    // Verify that some requests were rate limited
    expect(rateLimitedCount).toBeGreaterThan(0);
    expect(successCount).toBeGreaterThan(0);
  });

  test('should properly handle large image processing', async ({ request }) => {
    // Use a larger test image
    const largeImageUrl =
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=4000&q=100';

    const response = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
      },
      data: {
        imageUrl: largeImageUrl,
      },
      timeout: 60000, // 60 second timeout for large images
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    const executionId = data.executionId;

    // Wait for processing with extended timeout
    let execution;
    let attempts = 0;
    const maxAttempts = 60; // 60 seconds for large image

    while (attempts < maxAttempts) {
      const statusResponse = await request.get(`/api/v1/executions/${executionId}`);
      execution = await statusResponse.json();

      if (execution.status === 'completed' || execution.status === 'failed') {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
      attempts++;
    }

    expect(execution.status).toBe('completed');
  });

  test('should track execution metrics and performance', async ({ request }) => {
    // Get metrics before execution
    const metricsBeforeResponse = await request.get('/api/v1/metrics');
    expect(metricsBeforeResponse.ok()).toBeTruthy();
    const metricsBefore = await metricsBeforeResponse.text();

    // Execute workflow
    const triggerResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
      },
      data: {
        imageUrl: testImageUrl,
      },
    });

    const { executionId } = await triggerResponse.json();

    // Wait for completion
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Get metrics after execution
    const metricsAfterResponse = await request.get('/api/v1/metrics');
    const metricsAfter = await metricsAfterResponse.text();

    // Verify metrics are updated
    expect(metricsAfter).toContain('workflow_executions_total');
    expect(metricsAfter).toContain('image_processing_duration');
    expect(metricsAfter).toContain('webhook_requests_total');

    // Get execution details for performance data
    const executionResponse = await request.get(`/api/v1/executions/${executionId}`);
    const execution = await executionResponse.json();

    // Verify performance tracking
    expect(execution).toHaveProperty('startedAt');
    expect(execution).toHaveProperty('completedAt');

    if (execution.completedAt && execution.startedAt) {
      const duration =
        new Date(execution.completedAt).getTime() - new Date(execution.startedAt).getTime();
      expect(duration).toBeLessThan(30000); // Should complete within 30 seconds
    }
  });

  test('should handle workflow updates during execution', async ({ request }) => {
    // Start an execution
    const triggerResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        Authorization: `Bearer ${webhookToken}`,
      },
      data: {
        imageUrl: testImageUrl,
      },
    });

    const { executionId } = await triggerResponse.json();

    // Immediately try to update the workflow
    const updateResponse = await request.put(`/api/v1/workflows/${workflowId}`, {
      data: {
        name: 'Updated During Execution',
      },
    });

    // Update should succeed but not affect running execution
    expect(updateResponse.ok()).toBeTruthy();

    // Wait for execution to complete
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Verify execution completed with original configuration
    const executionResponse = await request.get(`/api/v1/executions/${executionId}`);
    const execution = await executionResponse.json();

    expect(execution.status).toBe('completed');
    expect(execution.workflowSnapshot).toBeDefined();
  });

  test.afterAll(async ({ request }) => {
    // Clean up test workflow
    if (workflowId) {
      await request.delete(`/api/v1/workflows/${workflowId}`);
    }
  });
});
