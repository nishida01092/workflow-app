import { test, expect } from '@playwright/test';

test.describe('Workflow Management', () => {
  test('should load the homepage', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('workflow-app');
  });

  test('should navigate to workflows page', async ({ page }) => {
    await page.goto('/');
    await page.click('a[href="/workflows"]');
    await expect(page).toHaveURL('/workflows');
  });

  test('should create a new workflow', async ({ page }) => {
    await page.goto('/workflows/new');

    // Fill workflow form
    await page.fill('input[name="name"]', 'Test Workflow');
    await page.fill('textarea[name="description"]', 'This is a test workflow');

    // Submit form
    await page.click('button[type="submit"]');

    // Verify redirect to workflow editor
    await expect(page).toHaveURL(/\/workflows\/[a-z0-9-]+$/);
  });
});
