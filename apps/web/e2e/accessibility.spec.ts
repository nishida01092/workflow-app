import { test, expect } from '@playwright/test';
import { injectAxe, checkA11y } from 'axe-playwright';

test.describe('Accessibility', () => {
  test('should have no accessibility violations on dashboard', async ({ page }) => {
    await page.goto('/');
    await injectAxe(page);
    await checkA11y(page, null, {
      detailedReport: true,
      detailedReportOptions: {
        html: true,
      },
    });
  });

  test('should have no accessibility violations on workflows page', async ({ page }) => {
    await page.goto('/workflows');
    await injectAxe(page);
    await checkA11y(page, null, {
      detailedReport: true,
      detailedReportOptions: {
        html: true,
      },
    });
  });

  test('should have no accessibility violations on workflow editor', async ({ page }) => {
    await page.goto('/workflows/new');
    await injectAxe(page);

    // Exclude React Flow canvas from a11y check as it uses aria-hidden for decorative elements
    await checkA11y(page, null, {
      exclude: ['.react-flow__renderer'],
      detailedReport: true,
      detailedReportOptions: {
        html: true,
      },
    });
  });

  test('should support keyboard navigation', async ({ page }) => {
    await page.goto('/');

    // Tab through main navigation
    await page.keyboard.press('Tab');
    await expect(page.locator('a:has-text("Dashboard")')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('a:has-text("Workflows")')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('a:has-text("Executions")')).toBeFocused();

    // Navigate to workflows using Enter
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/workflows');

    // Tab through workflow actions
    await page.keyboard.press('Tab');
    await expect(page.locator('button:has-text("Create Workflow")')).toBeFocused();

    // Test escape key closes modals
    await page.click('button:has-text("Create Workflow")');
    await expect(page.locator('.modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal')).not.toBeVisible();
  });

  test('should have proper ARIA labels and roles', async ({ page }) => {
    await page.goto('/workflows');

    // Check main navigation
    await expect(page.locator('nav[aria-label="Main navigation"]')).toBeVisible();

    // Check table structure
    const table = page.locator('table[role="table"]');
    await expect(table).toBeVisible();
    await expect(table.locator('thead[role="rowgroup"]')).toBeVisible();
    await expect(table.locator('tbody[role="rowgroup"]')).toBeVisible();

    // Check form labels
    await page.goto('/workflows/new');
    const nameInput = page.locator('input[name="workflowName"]');
    await expect(nameInput).toHaveAttribute('aria-label', 'Workflow name');

    // Check button labels
    await expect(page.locator('button[aria-label="Add node"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Save workflow"]')).toBeVisible();
  });

  test('should support screen reader announcements', async ({ page }) => {
    await page.goto('/workflows');

    // Verify live region exists
    await expect(page.locator('[role="status"][aria-live="polite"]')).toBeVisible();

    // Trigger an action that updates live region
    await page.click('button:has-text("Create Workflow")');

    // Check that status is announced
    const liveRegion = page.locator('[role="status"][aria-live="polite"]');
    await expect(liveRegion).toContainText(/Creating new workflow|Workflow editor opened/);
  });

  test('should maintain focus management in modals', async ({ page }) => {
    await page.goto('/workflows');

    // Open a modal
    const firstWorkflow = page.locator('.workflow-row').first();
    await firstWorkflow.locator('button[aria-label="More actions"]').click();
    await page.click('button:has-text("Delete")');

    // Verify focus is trapped in modal
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    // First focusable element should be focused
    await expect(modal.locator('button').first()).toBeFocused();

    // Tab through modal elements
    await page.keyboard.press('Tab');
    await expect(modal.locator('button:has-text("Cancel")')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(modal.locator('button:has-text("Delete")')).toBeFocused();

    // Tab should cycle back to first element
    await page.keyboard.press('Tab');
    await expect(modal.locator('button').first()).toBeFocused();

    // Close modal and verify focus returns
    await page.keyboard.press('Escape');
    await expect(firstWorkflow.locator('button[aria-label="More actions"]')).toBeFocused();
  });

  test('should provide sufficient color contrast', async ({ page }) => {
    await page.goto('/');
    await injectAxe(page);

    // Check color contrast specifically
    await checkA11y(page, null, {
      rules: {
        'color-contrast': { enabled: true },
      },
      detailedReport: true,
    });
  });

  test('should support reduced motion preferences', async ({ page }) => {
    // Set prefers-reduced-motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    // Verify animations are disabled
    const animatedElement = page.locator('.metric-card');
    const animationStyle = await animatedElement.evaluate(
      (el) => window.getComputedStyle(el).animationDuration,
    );

    expect(animationStyle).toBe('0s');
  });

  test('should have skip navigation links', async ({ page }) => {
    await page.goto('/');

    // Focus skip link
    await page.keyboard.press('Tab');

    const skipLink = page.locator('a:has-text("Skip to main content")');
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();

    // Use skip link
    await page.keyboard.press('Enter');

    // Verify main content has focus
    await expect(page.locator('main')).toBeFocused();
  });

  test('should provide text alternatives for images', async ({ page }) => {
    await page.goto('/');

    // Check all images have alt text
    const images = page.locator('img');
    const imageCount = await images.count();

    for (let i = 0; i < imageCount; i++) {
      const img = images.nth(i);
      const altText = await img.getAttribute('alt');
      expect(altText).toBeTruthy();
      expect(altText).not.toBe(''); // Alt text should be meaningful
    }

    // Check icons have proper labels
    const iconButtons = page.locator('button:has(svg)');
    const iconCount = await iconButtons.count();

    for (let i = 0; i < iconCount; i++) {
      const button = iconButtons.nth(i);
      const ariaLabel = await button.getAttribute('aria-label');
      const text = await button.textContent();

      // Button should have either aria-label or visible text
      expect(ariaLabel || text?.trim()).toBeTruthy();
    }
  });

  test('should handle focus indicators properly', async ({ page }) => {
    await page.goto('/');

    // Tab to first interactive element
    await page.keyboard.press('Tab');

    // Get focused element
    const focusedElement = page.locator(':focus');

    // Check focus ring is visible
    const outlineStyle = await focusedElement.evaluate((el) => {
      const styles = window.getComputedStyle(el);
      return {
        outlineWidth: styles.outlineWidth,
        outlineStyle: styles.outlineStyle,
        outlineColor: styles.outlineColor,
      };
    });

    expect(parseInt(outlineStyle.outlineWidth)).toBeGreaterThan(0);
    expect(outlineStyle.outlineStyle).not.toBe('none');
  });
});
