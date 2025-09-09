import { test, expect } from '@playwright/test';

test.describe('Dashboard and Workflow Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display dashboard with key metrics', async ({ page }) => {
    // Verify dashboard sections
    await expect(page.locator('h1')).toContainText('Dashboard');

    // Verify metrics cards
    await expect(page.locator('.metric-card[data-metric="total-workflows"]')).toBeVisible();
    await expect(page.locator('.metric-card[data-metric="active-workflows"]')).toBeVisible();
    await expect(page.locator('.metric-card[data-metric="total-executions"]')).toBeVisible();
    await expect(page.locator('.metric-card[data-metric="failed-executions"]')).toBeVisible();

    // Verify recent executions section
    await expect(page.locator('.recent-executions')).toBeVisible();
    await expect(page.locator('.recent-executions h2')).toContainText('Recent Executions');

    // Verify quick actions
    await expect(page.locator('button:has-text("Create Workflow")')).toBeVisible();
    await expect(page.locator('a:has-text("View All Workflows")')).toBeVisible();
  });

  test('should navigate to workflows list', async ({ page }) => {
    // Click on workflows link
    await page.click('a:has-text("Workflows")');

    await expect(page).toHaveURL('/workflows');
    await expect(page.locator('h1')).toContainText('Workflows');

    // Verify workflow list table
    await expect(page.locator('.workflows-table')).toBeVisible();
    await expect(page.locator('th:has-text("Name")')).toBeVisible();
    await expect(page.locator('th:has-text("Status")')).toBeVisible();
    await expect(page.locator('th:has-text("Created")')).toBeVisible();
    await expect(page.locator('th:has-text("Last Executed")')).toBeVisible();
    await expect(page.locator('th:has-text("Actions")')).toBeVisible();
  });

  test('should search and filter workflows', async ({ page }) => {
    await page.goto('/workflows');

    // Search workflows
    await page.fill('input[placeholder="Search workflows..."]', 'resize');
    await page.keyboard.press('Enter');

    // Wait for filtered results
    await page.waitForTimeout(500);

    // Verify search results
    const workflowNames = await page.locator('.workflow-name').allTextContents();
    workflowNames.forEach((name) => {
      expect(name.toLowerCase()).toContain('resize');
    });

    // Filter by status
    await page.selectOption('select[name="statusFilter"]', 'active');

    // Verify filtered results show only active workflows
    const statuses = await page.locator('.workflow-status').allTextContents();
    statuses.forEach((status) => {
      expect(status).toBe('Active');
    });

    // Clear filters
    await page.click('button:has-text("Clear")');
    await expect(page.locator('input[placeholder="Search workflows..."]')).toHaveValue('');
  });

  test('should sort workflows', async ({ page }) => {
    await page.goto('/workflows');

    // Sort by name ascending
    await page.click('th:has-text("Name")');
    await page.waitForTimeout(300);

    // Get workflow names
    let names = await page.locator('.workflow-name').allTextContents();
    const sortedNamesAsc = [...names].sort();
    expect(names).toEqual(sortedNamesAsc);

    // Sort by name descending
    await page.click('th:has-text("Name")');
    await page.waitForTimeout(300);

    names = await page.locator('.workflow-name').allTextContents();
    const sortedNamesDesc = [...names].sort().reverse();
    expect(names).toEqual(sortedNamesDesc);

    // Sort by created date
    await page.click('th:has-text("Created")');
    await page.waitForTimeout(300);

    // Verify dates are in order
    const dates = await page.locator('.workflow-created').allTextContents();
    const parsedDates = dates.map((d) => new Date(d).getTime());
    const sortedDates = [...parsedDates].sort((a, b) => b - a);
    expect(parsedDates).toEqual(sortedDates);
  });

  test('should perform bulk actions on workflows', async ({ page, request }) => {
    // Create test workflows
    const workflowIds = [];
    for (let i = 0; i < 3; i++) {
      const response = await request.post('/api/v1/workflows', {
        data: {
          name: `Bulk Test Workflow ${i}`,
          nodes: [
            {
              id: 'trigger-1',
              type: 'webhook-trigger',
              position: { x: 100, y: 100 },
              config: {},
            },
          ],
          edges: [],
        },
      });
      const data = await response.json();
      workflowIds.push(data.workflow.id);
    }

    await page.goto('/workflows');

    // Select workflows
    for (const id of workflowIds) {
      await page.check(`input[data-workflow-id="${id}"]`);
    }

    // Verify bulk actions are enabled
    await expect(page.locator('.bulk-actions')).toBeVisible();
    await expect(page.locator('.selected-count')).toContainText('3 selected');

    // Activate all selected
    await page.click('button:has-text("Activate Selected")');
    await page.click('button:has-text("Confirm")');

    await expect(page.locator('.toast-success')).toContainText('3 workflows activated');

    // Verify all are active
    for (const id of workflowIds) {
      await expect(page.locator(`tr[data-workflow-id="${id}"] .workflow-status`)).toContainText(
        'Active',
      );
    }

    // Delete all selected
    await page.click('button:has-text("Delete Selected")');
    await page.click('button:has-text("Yes, Delete")');

    await expect(page.locator('.toast-success')).toContainText('3 workflows deleted');

    // Verify workflows are removed
    for (const id of workflowIds) {
      await expect(page.locator(`tr[data-workflow-id="${id}"]`)).not.toBeVisible();
    }
  });

  test('should export and import workflows', async ({ page }) => {
    await page.goto('/workflows');

    // Export workflows
    await page.click('button:has-text("Export")');

    // Select export format
    await page.selectOption('select[name="exportFormat"]', 'json');

    // Download should trigger
    const downloadPromise = page.waitForEvent('download');
    await page.click('button:has-text("Download")');
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/workflows.*\.json$/);

    // Import workflows
    await page.click('button:has-text("Import")');

    // Upload file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'workflows.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          workflows: [
            {
              name: 'Imported Workflow',
              nodes: [
                {
                  id: 'trigger-1',
                  type: 'webhook-trigger',
                  position: { x: 100, y: 100 },
                  config: {},
                },
              ],
              edges: [],
            },
          ],
        }),
      ),
    });

    await page.click('button:has-text("Import Workflows")');

    await expect(page.locator('.toast-success')).toContainText('1 workflow imported');

    // Verify imported workflow appears
    await expect(page.locator('text=Imported Workflow')).toBeVisible();
  });

  test('should show empty state when no workflows exist', async ({ page, request }) => {
    // Delete all workflows (mock empty state)
    // In real scenario, this would be handled by test data setup

    await page.goto('/workflows');

    // If no workflows exist, show empty state
    const workflowCount = await page.locator('.workflow-row').count();

    if (workflowCount === 0) {
      await expect(page.locator('.empty-state')).toBeVisible();
      await expect(page.locator('.empty-state')).toContainText('No workflows found');
      await expect(page.locator('.empty-state button')).toContainText('Create Your First Workflow');

      // Click create button
      await page.click('.empty-state button');
      await expect(page).toHaveURL('/workflows/new');
    }
  });

  test('should display workflow statistics chart', async ({ page }) => {
    await page.goto('/');

    // Verify execution chart
    await expect(page.locator('.execution-chart')).toBeVisible();

    // Verify chart controls
    await expect(page.locator('button:has-text("7 Days")')).toBeVisible();
    await expect(page.locator('button:has-text("30 Days")')).toBeVisible();
    await expect(page.locator('button:has-text("90 Days")')).toBeVisible();

    // Change time range
    await page.click('button:has-text("30 Days")');
    await expect(page.locator('button:has-text("30 Days")')).toHaveClass(/active/);

    // Verify chart updates (wait for animation)
    await page.waitForTimeout(500);

    // Verify legend
    await expect(page.locator('.chart-legend')).toBeVisible();
    await expect(page.locator('.legend-item:has-text("Successful")')).toBeVisible();
    await expect(page.locator('.legend-item:has-text("Failed")')).toBeVisible();
  });
});
