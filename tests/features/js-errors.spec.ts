import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { categoryPath, productPath, searchPath } from '../../helpers/navigation';
import { open } from '../../helpers/magento-waits';

const pages = [
  { name: 'homepage', path: '/' },
  { name: 'category', path: env.categoryUrlKey && categoryPath(env.categoryUrlKey) },
  { name: 'simple product', path: env.simpleUrlKey && productPath(env.simpleUrlKey) },
  { name: 'configurable product', path: env.configurableUrlKey && productPath(env.configurableUrlKey) },
  { name: 'search', path: searchPath(env.searchTerm) },
  { name: 'cart', path: '/checkout/cart/' },
  { name: 'contact', path: '/contact/' },
  { name: 'login', path: '/customer/account/login/' },
].filter(({ path }) => path);

test.describe('No uncaught JavaScript errors', () => {
  for (const { name, path } of pages) {
    test(name, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const response = await open(page, path);
      expect(response?.status(), `${path} status`).toBeLessThan(400);
      // Some stores defer scripts until the first interaction
      await page.mouse.wheel(0, 2_000);
      await page.waitForTimeout(1_000);
      expect(errors).toEqual([]);
    });
  }
});
