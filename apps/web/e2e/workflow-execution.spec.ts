import { test, expect } from '@playwright/test';

test.describe('Workflow Execution', () => {
  let workflowId: string;

  test.beforeAll(async ({ request }) => {
    // Create a test workflow via API
    const response = await request.post('/api/v1/workflows', {
      data: {
        name: 'E2E Test Workflow',
        description: 'Workflow for E2E execution tests',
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
              webhookUrl: 'https://example.com/result',
            },
          },
        ],
        edges: [
          {
            id: 'e1',
            source: 'trigger-1',
            target: 'resize-1',
          },
          {
            id: 'e2',
            source: 'resize-1',
            target: 'output-1',
          },
        ],
      },
    });

    const data = await response.json();
    workflowId = data.workflow.id;
  });

  test('should display workflow details and webhook URL', async ({ page }) => {
    await page.goto(`/workflows/${workflowId}`);

    // Verify workflow details
    await expect(page.locator('h1')).toContainText('E2E Test Workflow');
    await expect(page.locator('.workflow-description')).toContainText(
      'Workflow for E2E execution tests',
    );

    // Verify workflow status
    await expect(page.locator('.workflow-status')).toContainText('Draft');

    // Verify webhook URL section
    await expect(page.locator('.webhook-section')).toBeVisible();
    await expect(page.locator('.webhook-url')).toContainText(/\/api\/v1\/webhooks\//);

    // Test copy webhook URL
    await page.click('button:has-text("Copy URL")');
    await expect(page.locator('.toast-success')).toContainText('Webhook URL copied');
  });

  test('should activate and deactivate workflow', async ({ page }) => {
    await page.goto(`/workflows/${workflowId}`);

    // Activate workflow
    await page.click('button:has-text("Activate")');
    await expect(page.locator('.toast-success')).toContainText('Workflow activated');
    await expect(page.locator('.workflow-status')).toContainText('Active');

    // Deactivate workflow
    await page.click('button:has-text("Deactivate")');
    await expect(page.locator('.toast-success')).toContainText('Workflow deactivated');
    await expect(page.locator('.workflow-status')).toContainText('Inactive');
  });

  test('should generate and display webhook secret', async ({ page }) => {
    await page.goto(`/workflows/${workflowId}`);

    // Generate webhook secret
    await page.click('button:has-text("Generate Secret")');
    await expect(page.locator('.toast-success')).toContainText('Webhook secret generated');

    // Verify secret is displayed
    await expect(page.locator('.webhook-secret')).toBeVisible();
    await expect(page.locator('.webhook-secret input')).toHaveAttribute('type', 'password');

    // Toggle secret visibility
    await page.click('button[aria-label="Show secret"]');
    await expect(page.locator('.webhook-secret input')).toHaveAttribute('type', 'text');

    // Copy secret
    await page.click('button:has-text("Copy Secret")');
    await expect(page.locator('.toast-success')).toContainText('Secret copied');
  });

  test('should show execution history', async ({ page, request }) => {
    // First activate the workflow
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });

    // Trigger an execution via API
    const execResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: 'https://example.com/test-image.jpg',
      },
    });

    const { executionId } = await execResponse.json();

    // Navigate to executions page
    await page.goto(`/workflows/${workflowId}/executions`);

    // Verify execution appears in the list
    await expect(page.locator('.execution-list')).toBeVisible();
    await expect(page.locator(`.execution-item[data-id="${executionId}"]`)).toBeVisible();

    // Verify execution status
    await expect(
      page.locator(`.execution-item[data-id="${executionId}"] .execution-status`),
    ).toContainText(/Queued|Processing|Completed/);

    // Click on execution to view details
    await page.click(`.execution-item[data-id="${executionId}"]`);
    await expect(page).toHaveURL(`/executions/${executionId}`);
  });

  test('should display execution details and logs', async ({ page, request }) => {
    // Trigger an execution
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });

    const execResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: 'https://example.com/test-image.jpg',
      },
    });

    const { executionId } = await execResponse.json();

    // Navigate to execution details
    await page.goto(`/executions/${executionId}`);

    // Verify execution details
    await expect(page.locator('h1')).toContainText('Execution Details');
    await expect(page.locator('.execution-id')).toContainText(executionId);

    // Verify execution steps
    await expect(page.locator('.execution-steps')).toBeVisible();
    await expect(page.locator('.step-item[data-node="trigger-1"]')).toBeVisible();
    await expect(page.locator('.step-item[data-node="resize-1"]')).toBeVisible();
    await expect(page.locator('.step-item[data-node="output-1"]')).toBeVisible();

    // Verify logs section
    await expect(page.locator('.execution-logs')).toBeVisible();

    // Test log refresh
    await page.click('button:has-text("Refresh Logs")');
    await expect(page.locator('.log-entry')).toBeVisible();
  });

  test('should cancel running execution', async ({ page, request }) => {
    // Create a long-running execution
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });

    const execResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: 'https://example.com/large-image.jpg',
      },
    });

    const { executionId } = await execResponse.json();

    // Navigate to execution details quickly
    await page.goto(`/executions/${executionId}`);

    // Wait for processing status
    await expect(page.locator('.execution-status')).toContainText('Processing', {
      timeout: 5000,
    });

    // Cancel execution
    await page.click('button:has-text("Cancel Execution")');

    // Confirm cancellation
    await page.click('button:has-text("Yes, Cancel")');

    // Verify execution is cancelled
    await expect(page.locator('.toast-success')).toContainText('Execution cancelled');
    await expect(page.locator('.execution-status')).toContainText('Cancelled');
  });

  test('should retry failed execution', async ({ page, request }) => {
    // Mock a failed execution by using invalid image URL
    await request.put(`/api/v1/workflows/${workflowId}`, {
      data: { status: 'active' },
    });

    const execResponse = await request.post(`/api/v1/webhooks/${workflowId}`, {
      data: {
        imageUrl: 'https://invalid-domain-that-does-not-exist.com/image.jpg',
      },
    });

    const { executionId } = await execResponse.json();

    // Wait for execution to fail
    await page.goto(`/executions/${executionId}`);
    await expect(page.locator('.execution-status')).toContainText('Failed', {
      timeout: 10000,
    });

    // Retry execution
    await page.click('button:has-text("Retry Execution")');

    // Verify new execution is created
    await expect(page.locator('.toast-success')).toContainText('Execution retried');

    // Should redirect to new execution
    await expect(page).not.toHaveURL(`/executions/${executionId}`);
    await expect(page.locator('.execution-status')).toContainText(/Queued|Processing/);
  });

  test('should filter executions by status and date', async ({ page }) => {
    await page.goto(`/workflows/${workflowId}/executions`);

    // Filter by status
    await page.selectOption('select[name="status"]', 'completed');
    await page.click('button:has-text("Apply Filters")');

    // Verify only completed executions are shown
    const statuses = await page.locator('.execution-status').allTextContents();
    statuses.forEach((status) => {
      expect(status).toBe('Completed');
    });

    // Filter by date range
    const today = new Date().toISOString().split('T')[0];
    await page.fill('input[name="startDate"]', today);
    await page.fill('input[name="endDate"]', today);
    await page.click('button:has-text("Apply Filters")');

    // Verify executions are from today
    const dates = await page.locator('.execution-date').allTextContents();
    dates.forEach((date) => {
      expect(date).toContain(today);
    });

    // Clear filters
    await page.click('button:has-text("Clear Filters")');
    await expect(page.locator('select[name="status"]')).toHaveValue('');
  });

  test.afterAll(async ({ request }) => {
    // Clean up: delete the test workflow
    await request.delete(`/api/v1/workflows/${workflowId}`);
  });
});
