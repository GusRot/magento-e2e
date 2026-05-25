/**
 * Navigation helpers for Magento storefront pages.
 */
import { Page } from '@playwright/test';
import { waitForPageReady } from './magento-waits';

/**
 * Navigate to a category by its URL key and wait for the page to be ready.
 * Example: navigateToCategory(page, 'accessories')
 */
export async function navigateToCategory(page: Page, urlKey: string): Promise<void> {
  await page.goto(`/${urlKey}.html`);
  await waitForPageReady(page);
}

/**
 * Navigate to a product detail page by its URL key.
 * Example: navigateToProduct(page, 'fusion-backpack')
 */
export async function navigateToProduct(page: Page, urlKey: string): Promise<void> {
  await page.goto(`/${urlKey}.html`);
  await waitForPageReady(page);
}

/**
 * Perform a search using the header search form and wait for results.
 */
export async function search(page: Page, term: string): Promise<void> {
  // Luma default: #search is always visible — delete the trigger lines and use directly:
  //   const searchInput = page.locator('#search');
  //   await searchInput.fill(term);
  //   await searchInput.press('Enter');
  //
  // Custom theme: #search is hidden behind a toggle; must click the trigger first.
  const trigger = page.locator('.action.search.search-dropdown-trigger, .action.search').first();
  await trigger.click();
  const searchInput = page.locator('#search');
  await searchInput.waitFor({ state: 'visible', timeout: 5_000 });
  await searchInput.fill(term);
  await searchInput.press('Enter');
  await waitForPageReady(page);
}

/**
 * Navigate to the checkout and wait for the KO-driven checkout SPA to boot.
 * Magento's checkout is a full Knockout SPA; it takes longer than a normal page load.
 */
export async function navigateToCheckout(page: Page): Promise<void> {
  await page.goto('/checkout');
  // Wait for the first checkout step to become visible
  await page.waitForSelector('#checkout, .checkout-container', { timeout: 30_000 });
  await waitForPageReady(page);
}
