import { test, expect } from '../../fixtures';
import { login, credentialsFromEnv } from '../../helpers/auth';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY  = process.env.PRODUCT_SIMPLE_URL_KEY;
const HAS_CREDENTIALS = !!(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD);

// ── Guest behaviour ───────────────────────────────────────────────────────────

test.describe('Wishlist — Guest', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');

  test('clicking Add to Wish List as a guest redirects to login', async ({ productPage, page }) => {
    await page.context().clearCookies();
    await productPage.goto(SIMPLE_URL_KEY!);

    const wishlistBtn = page.locator('a.action.towishlist, [data-action="add-to-wishlist"]').first();
    await expect(wishlistBtn).toBeVisible({ timeout: 10_000 });
    await wishlistBtn.click();
    await waitForPageReady(page);

    await expect(page).toHaveURL(/customer\/account\/login/, { timeout: 15_000 });
  });
});

// ── Authenticated behaviour ───────────────────────────────────────────────────
//
// Serial: add product → verify on wishlist → remove → verify gone.

test.describe('Wishlist — Authenticated', () => {
  test.skip(!SIMPLE_URL_KEY,  'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    await login(page, credentialsFromEnv());
  });

  test('add product to wishlist redirects to wishlist page with the item', async ({ productPage, page }) => {
    await productPage.goto(SIMPLE_URL_KEY!);

    const wishlistBtn = page.locator('a.action.towishlist, [data-action="add-to-wishlist"]').first();
    await expect(wishlistBtn).toBeVisible({ timeout: 10_000 });
    await wishlistBtn.click();
    await waitForPageReady(page);

    // Magento redirects to /wishlist/ after adding
    await expect(page).toHaveURL(/wishlist/, { timeout: 15_000 });

    // At least one product item should be visible
    const wishlistItem = page.locator('li:has(a[href*="wishlist/index"]), .wishlist-item, #wishlist-view-form li').first();
    await expect(wishlistItem).toBeVisible({ timeout: 10_000 });
  });

  test('wishlist page shows added product', async ({ page }) => {
    await page.goto('/wishlist/');
    await waitForPageReady(page);

    await expect(page.getByRole('heading', { name: /wish list/i, level: 1 })).toBeVisible();
    const item = page.locator('li:has(a[href*="wishlist/index"]), .wishlist-item, #wishlist-view-form li').first();
    await expect(item).toBeVisible();
  });

  test('remove item from wishlist empties it', async ({ page }) => {
    await page.goto('/wishlist/');
    await waitForPageReady(page);

    const removeBtn = page.locator(
      'a:has-text("Remove item"), .btn-remove, .wishlist-item .action.delete, a[title*="Remove"]',
    ).first();
    await expect(removeBtn).toBeVisible({ timeout: 10_000 });

    page.once('dialog', (dialog) => dialog.accept());
    await removeBtn.click();
    await waitForLoader(page);
    await waitForPageReady(page);

    // Either empty-wishlist message is shown or no items remain
    const emptyMsg  = page.locator('.message-notice, .wishlist-empty, .no-items');
    const itemCount = await page.locator('li:has(a[href*="wishlist/index"]), .wishlist-item, #wishlist-view-form li').count();

    const isEmpty = await emptyMsg.first().isVisible({ timeout: 5_000 }).catch(() => false);
    expect(isEmpty || itemCount === 0).toBe(true);
  });
});
