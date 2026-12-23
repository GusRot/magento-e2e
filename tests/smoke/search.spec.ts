import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';

test.describe('Search', () => {
  test('a known term returns products', async ({ homePage, searchResultsPage, page }) => {
    await homePage.goto();
    await homePage.search(env.searchTerm);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(searchResultsPage.resultItems.first()).toBeVisible({ timeout: 15_000 });
  });

  test('a nonsense term shows the no-results message', async ({ homePage, searchResultsPage }) => {
    await homePage.goto();
    await homePage.search('xq9zz_nonexistent_item_xyz');
    await expect(searchResultsPage.noResultsMessage.first()).toBeVisible();
    await expect(searchResultsPage.resultItems).toHaveCount(0);
  });
});
