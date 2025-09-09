import { test, expect } from '@playwright/test';

test.describe('Error Handling and Edge Cases', () => {
  let workflowId: string;

  test.beforeAll(async ({ request }) => {
    // Create a workflow for error testing
    const response = await request.post('/api/v1/workflows', {
      data: {
        name: 'Error Test Workflow',
        description: 'Workflow for testing error scenarios',
        nodes: [
          {
            id: 'trigger-1',
            type: 'webhook-trigger',
            position: { x: 100, y: 100 },
            config: {},
          },
          {
            id: 'resize-1',
            type: 'resize',
            position: { x: 300, y: 100 },
            config: {
              width: 800,
              height: 600,
              fit: 'cover',
            },
          },
          {
            id: 'output-1',
            type: 'webhook-output',
            position: { x: 500, y: 100 },
            config: {
              webhookUrl: 'https://example.com/webhook',
            },
          },
        ],
        edges: [
          { id: 'e1', source: 'trigger-1', target: 'resize-1' },
          { id: 'e2', source: 'resize-1', target: 'output-1' },
        ],
      },
    });

    const data = await response.json();
    workflowId = data.workflow.id;

    // Activate workflow
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });
  });

  test('should display error when workflow execution fails', async ({ page, request }) => {
    // Trigger workflow with invalid image URL
    const execResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: 'https://invalid-domain-12345.com/image.jpg',
      },
    });

    const { executionId } = await execResponse.json();

    // Navigate to execution details
    await page.goto(`/executions/${executionId}`);

    // Wait for execution to fail
    await expect(page.locator('.execution-status')).toContainText('Failed', {
      timeout: 15000,
    });

    // Verify error details are shown
    await expect(page.locator('.error-details')).toBeVisible();
    await expect(page.locator('.error-message')).toContainText(
      /failed to fetch|network error|invalid url/i,
    );

    // Verify failed step is highlighted
    await expect(page.locator('.step-item[data-node="resize-1"] .step-status')).toHaveClass(
      /failed/,
    );

    // Verify error boundary is working
    await expect(page.locator('.error-boundary-fallback')).not.toBeVisible();
  });

  test('should handle network errors gracefully', async ({ page, context }) => {
    // Block API requests to simulate network failure
    await context.route('**/api/v1/**', (route) => route.abort());

    await page.goto('/workflows');

    // Verify error message is displayed
    await expect(page.locator('.network-error')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator('.network-error')).toContainText(/network error|connection failed/i);

    // Verify retry button is available
    await expect(page.locator('button:has-text("Retry")')).toBeVisible();

    // Unblock requests
    await context.unroute('**/api/v1/**');

    // Click retry
    await page.click('button:has-text("Retry")');

    // Verify page loads successfully
    await expect(page.locator('.network-error')).not.toBeVisible();
    await expect(page.locator('h1')).toContainText('Workflows');
  });

  test('should handle invalid workflow configurations', async ({ page }) => {
    await page.goto('/workflows/new');

    // Add nodes without required connections
    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Output');

    // Try to save without connecting nodes
    await page.fill('input[name="workflowName"]', 'Invalid Config Workflow');
    await page.click('button:has-text("Save Workflow")');

    // Verify validation error
    await expect(page.locator('.validation-error')).toBeVisible();
    await expect(page.locator('.validation-error')).toContainText(
      /nodes must be connected|invalid workflow/i,
    );

    // Fix by adding trigger and connections
    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Trigger');

    // Connect nodes properly
    const triggerOutput = page.locator('.react-flow__node[data-type="webhook-trigger"] .source');
    const resizeInput = page.locator('.react-flow__node[data-type="resize"] .target');
    await triggerOutput.dragTo(resizeInput);

    const resizeOutput = page.locator('.react-flow__node[data-type="resize"] .source');
    const outputInput = page.locator('.react-flow__node[data-type="webhook-output"] .target');
    await resizeOutput.dragTo(outputInput);

    // Save should now work
    await page.click('button:has-text("Save Workflow")');
    await expect(page.locator('.toast-success')).toContainText('Workflow created successfully');
  });

  test('should handle session timeout gracefully', async ({ page, context }) => {
    await page.goto('/workflows');

    // Simulate session timeout by intercepting auth check
    await context.route('**/api/v1/auth/check', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Session expired' }),
      }),
    );

    // Trigger an action that requires auth
    await page.click('button:has-text("Create Workflow")');

    // Verify session timeout message
    await expect(page.locator('.session-expired')).toBeVisible();
    await expect(page.locator('.session-expired')).toContainText(/session expired|please log in/i);

    // Verify redirect or login prompt
    await expect(page.locator('button:has-text("Log In")')).toBeVisible();
  });

  test('should recover from component crashes', async ({ page }) => {
    await page.goto(`/workflows/${workflowId}`);

    // Inject error to crash a component
    await page.evaluate(() => {
      const event = new Event('error');
      (event as any).error = new Error('Simulated component crash');
      window.dispatchEvent(event);
    });

    // Verify error boundary catches the error
    await expect(page.locator('.error-boundary')).toBeVisible();
    await expect(page.locator('.error-boundary')).toContainText(
      /something went wrong|error occurred/i,
    );

    // Verify recovery option
    await expect(page.locator('button:has-text("Reload")')).toBeVisible();

    // Click reload
    await page.click('button:has-text("Reload")');

    // Verify page recovers
    await expect(page.locator('.error-boundary')).not.toBeVisible();
    await expect(page.locator('h1')).toContainText('Error Test Workflow');
  });

  test('should handle API rate limiting with user feedback', async ({ page, context }) => {
    // Intercept API calls to simulate rate limiting
    await context.route('**/api/v1/workflows', (route) =>
      route.fulfill({
        status: 429,
        headers: {
          'X-RateLimit-Limit': '100',
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Date.now() + 60000),
        },
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Rate limit exceeded',
          retryAfter: 60,
        }),
      }),
    );

    await page.goto('/workflows');

    // Verify rate limit message
    await expect(page.locator('.rate-limit-error')).toBeVisible();
    await expect(page.locator('.rate-limit-error')).toContainText(/rate limit|too many requests/i);
    await expect(page.locator('.rate-limit-error')).toContainText(/try again in/i);

    // Verify countdown or retry timer
    await expect(page.locator('.retry-timer')).toBeVisible();
  });

  test('should validate file size limits', async ({ page, request }) => {
    // Attempt to process an image that exceeds size limit
    const largeImageUrl = 'https://sample-videos.com/img/Sample-jpg-image-30mb.jpg';

    const response = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: largeImageUrl,
      },
    });

    expect(response.status()).toBe(413);
    const error = await response.json();
    expect(error).toHaveProperty('error');
    expect(error.error).toContain('size limit');

    // Navigate to executions to see the failed attempt
    await page.goto(`/workflows/${workflowId}/executions`);

    // Verify size limit error is displayed
    const latestExecution = page.locator('.execution-item').first();
    await expect(latestExecution.locator('.execution-error')).toContainText(
      /size limit|too large/i,
    );
  });

  test('should handle browser back/forward navigation', async ({ page }) => {
    // Navigate through multiple pages
    await page.goto('/');
    await page.click('a:has-text("Workflows")');
    await expect(page).toHaveURL('/workflows');

    await page.click('button:has-text("Create Workflow")');
    await expect(page).toHaveURL('/workflows/new');

    // Go back
    await page.goBack();
    await expect(page).toHaveURL('/workflows');

    // Go back again
    await page.goBack();
    await expect(page).toHaveURL('/');

    // Go forward
    await page.goForward();
    await expect(page).toHaveURL('/workflows');

    // Verify page state is maintained
    await expect(page.locator('h1')).toContainText('Workflows');
  });

  test('should handle concurrent updates to same workflow', async ({ page, context, request }) => {
    // Open workflow in two tabs
    const page1 = page;
    const page2 = await context.newPage();

    await page1.goto(`/workflows/${workflowId}/edit`);
    await page2.goto(`/workflows/${workflowId}/edit`);

    // Make changes in first tab
    await page1.fill('input[name="workflowName"]', 'Updated by Tab 1');

    // Make different changes in second tab
    await page2.fill('input[name="workflowName"]', 'Updated by Tab 2');

    // Save in first tab
    await page1.click('button:has-text("Save")');
    await expect(page1.locator('.toast-success')).toContainText('saved');

    // Try to save in second tab
    await page2.click('button:has-text("Save")');

    // Should show conflict warning
    await expect(page2.locator('.conflict-warning')).toBeVisible();
    await expect(page2.locator('.conflict-warning')).toContainText(
      /conflict|modified by another user/i,
    );

    // Verify merge/overwrite options
    await expect(page2.locator('button:has-text("Reload")')).toBeVisible();
    await expect(page2.locator('button:has-text("Overwrite")')).toBeVisible();

    await page2.close();
  });

  test('should handle malformed webhook payloads', async ({ request }) => {
    // Test with malformed JSON
    const malformedResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      data: '{"imageUrl": "https://example.com/image.jpg"', // Missing closing brace
    });

    expect(malformedResponse.status()).toBe(400);
    const error = await malformedResponse.json();
    expect(error).toHaveProperty('error');
    expect(error.error).toContain('Invalid JSON');

    // Test with wrong content type
    const wrongTypeResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      headers: {
        'Content-Type': 'text/plain',
      },
      data: 'imageUrl=https://example.com/image.jpg',
    });

    expect(wrongTypeResponse.status()).toBe(400);
  });

  test.afterAll(async ({ request }) => {
    // Clean up
    if (workflowId) {
      await request.delete(`/api/v1/workflows/${workflowId}`);
    }
  });
});
