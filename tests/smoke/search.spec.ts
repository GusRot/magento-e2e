import { test, expect } from '../../fixtures';

/**
 * Set SMOKE_SEARCH_TERM in .env to a term that returns results in your catalog.
 * Example: SMOKE_SEARCH_TERM=precision
 */
const SEARCH_TERM = process.env.SMOKE_SEARCH_TERM ?? 'product';

test.describe('Search', () => {
  test('submitting a search term navigates to search results page', async ({ homePage, page }) => {
    await homePage.goto();
    await homePage.search(SEARCH_TERM);

    await expect(page).toHaveURL(/catalogsearch\/result/);
  });

  test('search results page renders an H1 heading', async ({ homePage, page }) => {
    await homePage.goto();
    await homePage.search(SEARCH_TERM);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('search with a known term returns at least one product', async ({ homePage, searchResultsPage }) => {
    await homePage.goto();
    await homePage.search(SEARCH_TERM);

    // Results may take a moment to render (KO-driven in some themes)
    await expect(searchResultsPage.resultItems.first()).toBeVisible({ timeout: 15_000 });

    const count = await searchResultsPage.resultItems.count();
    expect(count).toBeGreaterThan(0);
  });

  test('search for a nonsense string shows no-results message', async ({ homePage, page }) => {
    await homePage.goto();
    await homePage.search('xq9zz_nonexistent_item_xyz');

    // Magento shows a notice message when no results are found.
    // Filter by text to avoid matching the hidden age-gate message (.message.notice)
    // that appears first in the DOM on this storefront.
    // Luma default: .message.notice — safe on vanilla Luma (no age gate)
    const noResults = page.locator('.message.notice, .notice.message').filter({ hasText: /no results/i });
    await expect(noResults.first()).toBeVisible({ timeout: 10_000 });
  });
});
