import { test, expect } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';
import { open, waitForPageReady } from '../../helpers/magento-waits';

test.describe('Wish list', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);
  test.skip(!env.wishlistEnabled, 'The wish list is disabled on this store');

  test('sends guests to login', async ({ productPage, page }) => {
    await productPage.goto(env.simpleUrlKey);
    const add = page.locator('.product-info-main .action.towishlist');
    test.skip(await add.count() === 0, 'This theme has no wish list link on the product page');
    await add.click();
    await expect(page).toHaveURL(/customer\/account\/login/, { timeout: 20_000 });
  });

  test('customer can add and remove a product', { tag: '@writes' }, async ({ productPage, page }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    const items = page.locator('.products-grid.wishlist .product-item');
    await login(page);
    await productPage.goto(env.simpleUrlKey);
    const name = (await productPage.pageTitle.innerText()).trim();
    const add = page.locator('.product-info-main .action.towishlist');
    test.skip(await add.count() === 0, 'This theme has no wish list link on the product page');
    await add.click();
    await page.waitForURL(/wishlist/);
    await waitForPageReady(page);

    const item = items.filter({ hasText: name });
    await expect(item).toHaveCount(1);
    await item.hover();
    await item.locator('.btn-remove').click();
    await expect(page.locator('.message-success:visible').first()).toBeVisible({ timeout: 20_000 });
    await open(page, '/wishlist/');
    await expect(item).toHaveCount(0);
  });
});
