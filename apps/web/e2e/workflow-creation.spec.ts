import { test, expect } from '@playwright/test';

test.describe('Workflow Creation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should navigate to workflow editor for new workflow', async ({ page }) => {
    // Click on "Create Workflow" button
    await page.click('button:has-text("Create Workflow")');

    // Wait for navigation to workflow editor with new workflow
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Verify we're in the editor with new mode
    await expect(page.locator('h1')).toContainText('新しいワークフロー');

    // Verify quick start modal appears
    await expect(page.locator('text=ワークフローを開始する')).toBeVisible();
  });

  test('should create a simple image resize workflow', async ({ page }) => {
    // Navigate to workflows page and create new
    await page.goto('/workflows');
    await page.click('button:has-text("新規作成")');
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Close quick start modal
    await page.click('button:has-text("後で選択")');

    // Enter workflow name
    await page.fill('input[name="workflowName"]', 'Test Image Resize Workflow');
    await page.fill('textarea[name="description"]', 'E2E test workflow for image resizing');

    // Add webhook trigger node
    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Trigger');

    // Configure webhook trigger
    await page.click('.react-flow__node[data-type="webhook-trigger"]');
    await expect(page.locator('.node-config-panel')).toBeVisible();

    // Add resize node
    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    // Connect nodes
    // Drag from webhook trigger output to resize input
    const webhookOutput = page.locator('.react-flow__node[data-type="webhook-trigger"] .source');
    const resizeInput = page.locator('.react-flow__node[data-type="resize"] .target');

    await webhookOutput.dragTo(resizeInput);

    // Configure resize node
    await page.click('.react-flow__node[data-type="resize"]');
    await page.fill('input[name="width"]', '800');
    await page.fill('input[name="height"]', '600');
    await page.selectOption('select[name="fit"]', 'cover');

    // Add output webhook node
    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Output');

    // Connect resize to output
    const resizeOutput = page.locator('.react-flow__node[data-type="resize"] .source');
    const outputInput = page.locator('.react-flow__node[data-type="webhook-output"] .target');

    await resizeOutput.dragTo(outputInput);

    // Configure output webhook
    await page.click('.react-flow__node[data-type="webhook-output"]');
    await page.fill('input[name="webhookUrl"]', 'https://example.com/webhook/result');

    // Save workflow
    await page.click('button:has-text("Save Workflow")');

    // Verify success message
    await expect(page.locator('.toast-success')).toContainText('Workflow created successfully');

    // Verify redirect to workflow details
    await expect(page).toHaveURL(/\/workflows\/[a-zA-Z0-9-]+$/);
  });

  test('should validate workflow before saving', async ({ page }) => {
    // Navigate to workflows page and create new
    await page.goto('/workflows');
    await page.click('button:has-text("新規作成")');
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Close quick start modal
    await page.click('button:has-text("後で選択")');

    // Try to save without any nodes
    await page.fill('input[name="workflowName"]', 'Invalid Workflow');
    await page.click('button:has-text("Save Workflow")');

    // Should show validation error
    await expect(page.locator('.error-message')).toContainText(
      'Workflow must have at least one trigger node',
    );

    // Add only a resize node (no trigger)
    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    await page.click('button:has-text("Save Workflow")');

    // Should still show validation error
    await expect(page.locator('.error-message')).toContainText(
      'Workflow must have at least one trigger node',
    );
  });

  test('should allow editing node configurations', async ({ page }) => {
    // Navigate to workflows page and create new
    await page.goto('/workflows');
    await page.click('button:has-text("新規作成")');
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Close quick start modal
    await page.click('button:has-text("後で選択")');

    // Add resize node
    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    // Click on the node to open config
    await page.click('.react-flow__node[data-type="resize"]');

    // Verify config panel is open
    await expect(page.locator('.node-config-panel')).toBeVisible();
    await expect(page.locator('.node-config-panel h2')).toContainText('Resize Configuration');

    // Fill in configuration
    await page.fill('input[name="width"]', '1920');
    await page.fill('input[name="height"]', '1080');
    await page.selectOption('select[name="fit"]', 'contain');
    await page.check('input[name="withoutEnlargement"]');

    // Close config panel
    await page.keyboard.press('Escape');

    // Verify config panel is closed
    await expect(page.locator('.node-config-panel')).not.toBeVisible();

    // Re-open to verify values are saved
    await page.click('.react-flow__node[data-type="resize"]');
    await expect(page.locator('input[name="width"]')).toHaveValue('1920');
    await expect(page.locator('input[name="height"]')).toHaveValue('1080');
    await expect(page.locator('select[name="fit"]')).toHaveValue('contain');
    await expect(page.locator('input[name="withoutEnlargement"]')).toBeChecked();
  });

  test('should delete nodes and connections', async ({ page }) => {
    // Navigate to workflows page and create new
    await page.goto('/workflows');
    await page.click('button:has-text("新規作成")');
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Close quick start modal
    await page.click('button:has-text("後で選択")');

    // Add two nodes
    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Trigger');

    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    // Connect them
    const webhookOutput = page.locator('.react-flow__node[data-type="webhook-trigger"] .source');
    const resizeInput = page.locator('.react-flow__node[data-type="resize"] .target');
    await webhookOutput.dragTo(resizeInput);

    // Verify connection exists
    await expect(page.locator('.react-flow__edge')).toBeVisible();

    // Select and delete the resize node
    await page.click('.react-flow__node[data-type="resize"]');
    await page.keyboard.press('Delete');

    // Verify node and connection are deleted
    await expect(page.locator('.react-flow__node[data-type="resize"]')).not.toBeVisible();
    await expect(page.locator('.react-flow__edge')).not.toBeVisible();

    // Verify webhook trigger still exists
    await expect(page.locator('.react-flow__node[data-type="webhook-trigger"]')).toBeVisible();
  });

  test('should handle workflow duplication', async ({ page }) => {
    // First create a workflow
    await page.goto('/workflows');
    await page.click('button:has-text("新規作成")');
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);

    // Close quick start modal
    await page.click('button:has-text("後で選択")');
    await page.fill('input[name="workflowName"]', 'Original Workflow');

    // Add nodes
    await page.click('button:has-text("Add Node")');
    await page.click('text=Webhook Trigger');
    await page.click('button:has-text("Add Node")');
    await page.click('text=Resize');

    // Save
    await page.click('button:has-text("Save Workflow")');
    await expect(page.locator('.toast-success')).toContainText('Workflow created successfully');

    // Click duplicate button
    await page.click('button:has-text("Duplicate")');

    // Verify we're on a new workflow editor with copied data
    await page.waitForURL(/\/workflows\/[a-zA-Z0-9-]+\?mode=new/);
    await expect(page.locator('input[name="workflowName"]')).toHaveValue(
      'Original Workflow (Copy)',
    );

    // Verify nodes are copied
    await expect(page.locator('.react-flow__node[data-type="webhook-trigger"]')).toBeVisible();
    await expect(page.locator('.react-flow__node[data-type="resize"]')).toBeVisible();
  });
});
