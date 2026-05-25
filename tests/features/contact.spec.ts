import { test, expect } from '../../fixtures';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

test.describe('Contact form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
    await waitForPageReady(page);
  });

  test('contact page loads and renders the form', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /contact us/i })).toBeVisible();

    const form = page.locator('#contact-form');
    await expect(form).toBeVisible();
    await expect(form.locator('input[name="name"]')).toBeVisible();
    await expect(form.locator('input[name="email"]')).toBeVisible();
    await expect(form.locator('textarea[name="comment"]')).toBeVisible();
    await expect(form.locator('button[type="submit"]')).toBeVisible();
  });

  test('submitting the form shows a success message', async ({ page }) => {
    const form = page.locator('#contact-form');

    await form.locator('input[name="name"]').fill('E2E Test User');
    await form.locator('input[name="email"]').fill('e2e-test@example.com');
    await form.locator('input[name="telephone"]').fill('5125550100');
    await form.locator('textarea[name="comment"]').fill(
      'This is an automated test message. Please disregard.',
    );

    await form.locator('button[type="submit"]').click();
    await waitForLoader(page);

    // Magento shows a success message after the form is submitted
    const successMsg = page.locator('.message-success, .messages .message-success').first();
    await expect(successMsg).toBeVisible({ timeout: 15_000 });
  });

  test('submitting with missing required fields shows validation errors', async ({ page }) => {
    // Click submit without filling anything
    await page.locator('#contact-form button[type="submit"]').click();

    // Browser native validation or Magento field-level errors should appear
    const hasError = await page.locator(
      '.mage-error, .field-error, input:invalid, textarea:invalid',
    ).first().isVisible({ timeout: 5_000 }).catch(() => false);

    expect(hasError).toBe(true);
  });
});
