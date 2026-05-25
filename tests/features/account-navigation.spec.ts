/**
 * Account navigation — verifies that account sidebar links resolve correctly
 * and that the newsletter subscription toggle is functional.
 */
import { test, expect } from '../../fixtures';
import { login, credentialsFromEnv } from '../../helpers/auth';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

const HAS_CREDENTIALS = !!(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD);

test.describe('Account navigation — sidebar links', () => {
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');

  test.beforeEach(async ({ page }) => {
    await login(page, credentialsFromEnv());
    await page.goto('/customer/account');
    await waitForPageReady(page);
  });

  test('account dashboard is accessible', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /my account/i })).toBeVisible();
    // Account sidebar should be present
    await expect(page.locator('.nav.items')).toBeVisible();
  });

  test('My Orders link navigates to order history', async ({ page }) => {
    await page.locator('.nav.items a[href*="sales/order"], .nav.items a:has-text("My Orders")').first().click();
    await waitForPageReady(page);
    await expect(page).toHaveURL(/sales\/order\/history/);
    await expect(page.getByRole('heading', { name: /my orders/i })).toBeVisible();
  });

  test('My Wish List link navigates to wishlist', async ({ page }) => {
    await page.locator('.nav.items a[href*="wishlist"], .nav.items a:has-text("My Wish List")').first().click();
    await waitForPageReady(page);
    await expect(page).toHaveURL(/wishlist/);
  });

  test('Address Book link navigates to address book', async ({ page }) => {
    await page.locator('.nav.items a[href*="address"], .nav.items a:has-text("Address Book")').first().click();
    await waitForPageReady(page);
    await expect(page).toHaveURL(/customer\/address/);
    await expect(page.getByRole('heading', { name: /address book/i })).toBeVisible();
  });

  test('Account Information link navigates to edit page', async ({ page }) => {
    await page.locator(
      '.nav.items a[href*="account/edit"], .nav.items a:has-text("Account Information")',
    ).first().click();
    await waitForPageReady(page);
    await expect(page).toHaveURL(/customer\/account\/edit/);
    // Form should have the email and name fields
    await expect(page.locator('input[name="email"], input[name="firstname"]').first()).toBeVisible();
  });
});

// ── Newsletter subscription toggle ────────────────────────────────────────────
//
// Serial: read current state → toggle → save → verify → restore original state.

test.describe('Account — Newsletter subscription', () => {
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');
  test.describe.configure({ mode: 'serial' });

  let originalState: boolean;

  test.beforeEach(async ({ page }) => {
    await login(page, credentialsFromEnv());
  });

  test('newsletter manage page is accessible and shows subscription checkbox', async ({ page }) => {
    await page.goto('/newsletter/manage/');
    await waitForPageReady(page);

    const checkbox = page.locator('input[name="is_subscribed"], #subscription');
    await expect(checkbox).toBeVisible({ timeout: 10_000 });

    // Store the original state so we can restore it
    originalState = await checkbox.isChecked();
  });

  test('toggling subscription and saving updates the state', async ({ page }) => {
    await page.goto('/newsletter/manage/');
    await waitForPageReady(page);

    const checkbox = page.locator('input[name="is_subscribed"], #subscription');
    await expect(checkbox).toBeVisible({ timeout: 10_000 });

    const before = await checkbox.isChecked();

    // Toggle
    if (before) {
      await checkbox.uncheck();
    } else {
      await checkbox.check();
    }

    await page.locator('button[type="submit"].action.save, .action.save.primary').click();
    await waitForLoader(page);
    await waitForPageReady(page);

    // Success message from Magento
    const successMsg = page.locator('.message-success, .messages .message-success').first();
    await expect(successMsg).toBeVisible({ timeout: 10_000 });

    // Reload and verify state changed
    await page.goto('/newsletter/manage/');
    await waitForPageReady(page);
    const after = await checkbox.isChecked();
    expect(after).toBe(!before);
  });

  test('restore original newsletter subscription state', async ({ page }) => {
    await page.goto('/newsletter/manage/');
    await waitForPageReady(page);

    const checkbox = page.locator('input[name="is_subscribed"], #subscription');
    await expect(checkbox).toBeVisible({ timeout: 10_000 });

    const current = await checkbox.isChecked();

    // Only save if we need to change it back
    if (current !== originalState) {
      if (originalState) {
        await checkbox.check();
      } else {
        await checkbox.uncheck();
      }
      await page.locator('button[type="submit"].action.save, .action.save.primary').click();
      await waitForLoader(page);
    }

    // Final state should match original
    await page.goto('/newsletter/manage/');
    await waitForPageReady(page);
    expect(await checkbox.isChecked()).toBe(originalState);
  });
});
