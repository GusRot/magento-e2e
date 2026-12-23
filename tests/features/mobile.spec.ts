import { test, expect } from '../../fixtures';
import { getMinicartCount } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { categoryPath, NO_SIMPLE, productPath, searchPath } from '../../helpers/navigation';
import { open } from '../../helpers/magento-waits';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.describe('Mobile (390px)', () => {
  test('hamburger opens the menu', async ({ homePage, page }) => {
    await homePage.goto();
    const toggle = page.locator('.action.nav-toggle');
    test.skip(!(await toggle.isVisible()), 'No standard Luma menu toggle');
    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/nav-open/);
    await expect(homePage.mainNav.locator('a').first()).toBeInViewport();
  });

  test('add to cart and reach the checkout', async ({ productPage, checkoutPage, page }) => {
    test.skip(!env.simpleUrlKey, NO_SIMPLE);
    test.skip(!env.guestCheckout, 'Guest checkout is disabled on this store');
    test.setTimeout(150_000);
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await expect.poll(() => getMinicartCount(page)).toBeGreaterThan(0);
    await checkoutPage.goto();
    await expect(checkoutPage.shippingForm).toBeVisible();
  });

  const pages = [
    { name: 'homepage', path: '/' },
    { name: 'category', path: env.categoryUrlKey && categoryPath(env.categoryUrlKey) },
    { name: 'product', path: env.simpleUrlKey && productPath(env.simpleUrlKey) },
    { name: 'search', path: searchPath(env.searchTerm) },
    { name: 'cart', path: '/checkout/cart/' },
  ].filter(({ path }) => path);

  for (const { name, path } of pages) {
    test(`${name} does not scroll horizontally`, async ({ page }) => {
      await open(page, path);
      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollWidth - root.clientWidth;
      });
      expect(overflow, 'Something is wider than the screen').toBeLessThanOrEqual(1);
    });
  }
});
