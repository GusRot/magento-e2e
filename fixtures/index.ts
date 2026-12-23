/**
 * Import `test` and `expect` from here instead of `@playwright/test` to get the page objects
 * and a page prepared for Magento.
 */
import { Page, test as base } from '@playwright/test';
import { env } from '../helpers/env';
import { HomePage } from '../pages/HomePage';
import { CategoryPage } from '../pages/CategoryPage';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';

export type MagentoFixtures = {
  homePage: HomePage;
  categoryPage: CategoryPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  searchResultsPage: SearchResultsPage;
};

/** Pre-accept Magento's cookie notice and auto-close configured popups that block a click. */
export async function preparePage(page: Page): Promise<void> {
  await page.context().addCookies([
    { name: 'user_allowed_save_cookie', value: encodeURIComponent('{"1":1}'), url: env.baseUrl },
  ]);
  for (const selector of env.overlaySelectors) {
    await page.addLocatorHandler(
      page.locator(selector).first(),
      button => button.click({ timeout: 2_000 }).catch(() => {}),
      { noWaitAfter: true },
    );
  }
}

export const test = base.extend<MagentoFixtures>({
  page: async ({ page }, use) => {
    await preparePage(page);
    await use(page);
  },
  homePage: async ({ page }, use) => use(new HomePage(page)),
  categoryPage: async ({ page }, use) => use(new CategoryPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  searchResultsPage: async ({ page }, use) => use(new SearchResultsPage(page)),
});

export { expect } from '@playwright/test';
