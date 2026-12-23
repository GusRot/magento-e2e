import { test, expect } from '../../fixtures';
import { open, waitForMessage } from '../../helpers/magento-waits';

test.describe('Contact form', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, '/contact/');
    test.skip(await page.locator('#contact-form').count() === 0, 'No standard Magento contact form');
  });

  test('requires its mandatory fields', async ({ page }) => {
    const form = page.locator('#contact-form');
    await form.locator('button.submit').click();
    for (const name of ['name', 'email', 'comment']) {
      await expect(form.locator(`[name="${name}"]`)).toHaveAttribute('aria-invalid', 'true');
    }
  });

  test('sends a message', { tag: '@writes' }, async ({ page }) => {
    const form = page.locator('#contact-form');
    await form.locator('[name="name"]').fill('E2E Test User');
    await form.locator('[name="email"]').fill('e2e-test@example.com');
    await form.locator('[name="comment"]').fill('Automated test message. Please disregard.');
    await form.locator('button.submit').click();
    await waitForMessage(page, 'success', 30_000);
  });
});
