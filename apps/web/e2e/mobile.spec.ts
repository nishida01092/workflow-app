import { test, expect, devices } from '@playwright/test';

// Test on mobile viewport
test.use({ ...devices['iPhone 12'] });

test.describe('Mobile Experience', () => {
  test('should display mobile navigation menu', async ({ page }) => {
    await page.goto('/');

    // Desktop nav should be hidden
    await expect(page.locator('.desktop-nav')).not.toBeVisible();

    // Mobile menu button should be visible
    const menuButton = page.locator('button[aria-label="Open menu"]');
    await expect(menuButton).toBeVisible();

    // Open mobile menu
    await menuButton.click();

    // Verify menu is open
    const mobileMenu = page.locator('.mobile-menu');
    await expect(mobileMenu).toBeVisible();

    // Verify menu items
    await expect(mobileMenu.locator('a:has-text("Dashboard")')).toBeVisible();
    await expect(mobileMenu.locator('a:has-text("Workflows")')).toBeVisible();
    await expect(mobileMenu.locator('a:has-text("Executions")')).toBeVisible();

    // Close menu
    await page.click('button[aria-label="Close menu"]');
    await expect(mobileMenu).not.toBeVisible();
  });

  test('should adapt dashboard layout for mobile', async ({ page }) => {
    await page.goto('/');

    // Verify metrics are stacked vertically
    const metrics = page.locator('.metric-card');
    const firstMetric = metrics.first();
    const secondMetric = metrics.nth(1);

    const firstBox = await firstMetric.boundingBox();
    const secondBox = await secondMetric.boundingBox();

    // Second metric should be below first (stacked)
    expect(secondBox!.y).toBeGreaterThan(firstBox!.y + firstBox!.height);

    // Cards should take full width
    const viewportWidth = page.viewportSize()!.width;
    expect(firstBox!.width).toBeGreaterThan(viewportWidth * 0.9);
  });

  test('should show mobile-optimized workflow list', async ({ page }) => {
    await page.goto('/workflows');

    // Table should not be visible on mobile
    await expect(page.locator('.workflows-table')).not.toBeVisible();

    // Card layout should be visible
    await expect(page.locator('.workflow-cards')).toBeVisible();

    // Verify card contains essential info
    const firstCard = page.locator('.workflow-card').first();
    await expect(firstCard.locator('.workflow-name')).toBeVisible();
    await expect(firstCard.locator('.workflow-status')).toBeVisible();
    await expect(firstCard.locator('.workflow-actions')).toBeVisible();
  });

  test('should handle workflow editor on mobile', async ({ page }) => {
    await page.goto('/workflows/new');

    // Verify mobile-specific controls
    await expect(page.locator('.mobile-toolbar')).toBeVisible();

    // Node palette should be collapsed by default
    await expect(page.locator('.node-palette')).not.toBeVisible();

    // Open node palette
    await page.click('button[aria-label="Add node"]');
    await expect(page.locator('.node-palette')).toBeVisible();

    // Add a node
    await page.click('text=Webhook Trigger');

    // Palette should auto-close on mobile
    await expect(page.locator('.node-palette')).not.toBeVisible();

    // Verify touch instructions
    await expect(page.locator('.touch-hint')).toContainText('Tap and hold to connect nodes');
  });

  test('should support touch gestures in workflow editor', async ({ page }) => {
    await page.goto('/workflows/new');

    // Add a node
    await page.click('button[aria-label="Add node"]');
    await page.click('text=Webhook Trigger');

    const node = page.locator('.react-flow__node').first();
    const initialBox = await node.boundingBox();

    // Simulate drag gesture
    await page.touchscreen.tap(
      initialBox!.x + initialBox!.width / 2,
      initialBox!.y + initialBox!.height / 2,
    );
    await page.waitForTimeout(100);

    await page.touchscreen.tap(
      initialBox!.x + initialBox!.width / 2 + 100,
      initialBox!.y + initialBox!.height / 2 + 100,
    );

    // Verify node moved
    const newBox = await node.boundingBox();
    expect(newBox!.x).not.toBe(initialBox!.x);
  });

  test('should show mobile-friendly execution details', async ({ page }) => {
    // Navigate to an execution detail page
    await page.goto('/executions/test-execution-id');

    // Verify mobile layout
    await expect(page.locator('.execution-header')).toBeVisible();

    // Steps should be in accordion format on mobile
    const stepsAccordion = page.locator('.steps-accordion');
    await expect(stepsAccordion).toBeVisible();

    // Expand first step
    await stepsAccordion.locator('.step-header').first().click();
    await expect(stepsAccordion.locator('.step-content').first()).toBeVisible();

    // Logs should be in a scrollable container
    const logsContainer = page.locator('.logs-container');
    await expect(logsContainer).toHaveCSS('overflow-y', 'auto');
    await expect(logsContainer).toHaveCSS('max-height', /\d+px/);
  });

  test('should handle form inputs on mobile', async ({ page }) => {
    await page.goto('/workflows/new');

    // Open workflow settings
    await page.click('button[aria-label="Workflow settings"]');

    // Verify form is mobile-optimized
    const nameInput = page.locator('input[name="workflowName"]');
    const inputBox = await nameInput.boundingBox();
    const viewportWidth = page.viewportSize()!.width;

    // Input should be nearly full width
    expect(inputBox!.width).toBeGreaterThan(viewportWidth * 0.8);

    // Test virtual keyboard behavior
    await nameInput.click();

    // Input should be visible when keyboard is shown
    await expect(nameInput).toBeInViewport();

    // Fill form
    await nameInput.fill('Mobile Test Workflow');
    await page.locator('textarea[name="description"]').fill('Created on mobile');

    // Save button should be sticky at bottom
    const saveButton = page.locator('button:has-text("Save")');
    await expect(saveButton).toHaveCSS('position', 'fixed');
    await expect(saveButton).toHaveCSS('bottom', /\d+px/);
  });

  test('should show mobile-specific empty states', async ({ page }) => {
    await page.goto('/workflows');

    // If no workflows, check mobile empty state
    const emptyState = page.locator('.empty-state');
    if (await emptyState.isVisible()) {
      // Image should be smaller on mobile
      const image = emptyState.locator('img');
      const imageBox = await image.boundingBox();
      expect(imageBox!.width).toBeLessThan(300);

      // CTA button should be full width
      const ctaButton = emptyState.locator('button');
      const buttonBox = await ctaButton.boundingBox();
      const containerBox = await emptyState.boundingBox();
      expect(buttonBox!.width).toBeGreaterThan(containerBox!.width * 0.8);
    }
  });

  test('should handle orientation changes', async ({ page, context }) => {
    await page.goto('/');

    // Start in portrait
    await page.setViewportSize({ width: 390, height: 844 });

    // Verify portrait layout
    let metrics = page.locator('.metric-card');
    let firstBox = await metrics.first().boundingBox();
    expect(firstBox!.width).toBeGreaterThan(350);

    // Switch to landscape
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300); // Wait for re-render

    // Verify landscape layout adapts
    metrics = page.locator('.metric-card');
    firstBox = await metrics.first().boundingBox();
    const secondBox = await metrics.nth(1).boundingBox();

    // In landscape, cards might be side by side
    if (secondBox!.y === firstBox!.y) {
      // Cards are in a row
      expect(firstBox!.width).toBeLessThan(400);
    }
  });

  test('should optimize touch targets', async ({ page }) => {
    await page.goto('/workflows');

    // All interactive elements should be at least 44x44px (iOS HIG)
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();

    for (let i = 0; i < Math.min(buttonCount, 5); i++) {
      const button = buttons.nth(i);
      const box = await button.boundingBox();

      if (box) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }

    // Check link touch targets
    const links = page.locator('a');
    const linkCount = await links.count();

    for (let i = 0; i < Math.min(linkCount, 5); i++) {
      const link = links.nth(i);
      const box = await link.boundingBox();

      if (box) {
        // Links should have adequate padding for touch
        const styles = await link.evaluate((el) => {
          const computed = window.getComputedStyle(el);
          return {
            paddingTop: computed.paddingTop,
            paddingBottom: computed.paddingBottom,
          };
        });

        const totalHeight = box.height;
        expect(totalHeight).toBeGreaterThanOrEqual(44);
      }
    }
  });
});
