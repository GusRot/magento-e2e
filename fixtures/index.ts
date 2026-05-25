/**
 * Extended Playwright test fixtures.
 *
 * Import `test` and `expect` from this file instead of `@playwright/test`
 * to get pre-wired page objects and Magento helpers injected automatically.
 *
 * Usage in a spec file:
 *   import { test, expect } from '../../fixtures';
 */
import { test as base } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { CategoryPage } from '../pages/CategoryPage';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { dismissCookieConsent } from '../helpers/magento-waits';

export type MagentoFixtures = {
  homePage: HomePage;
  categoryPage: CategoryPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  searchResultsPage: SearchResultsPage;
};

export const test = base.extend<MagentoFixtures>({
  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  categoryPage: async ({ page }, use) => {
    await use(new CategoryPage(page));
  },
  productPage: async ({ page }, use) => {
    await use(new ProductPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },
  searchResultsPage: async ({ page }, use) => {
    await use(new SearchResultsPage(page));
  },
});

export { expect } from '@playwright/test';
