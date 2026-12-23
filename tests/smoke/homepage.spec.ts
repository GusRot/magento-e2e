import { test, expect } from '../../fixtures';

test.describe('Homepage', () => {
  test('responds with HTTP 200 and a title', async ({ homePage, page }) => {
    const response = await homePage.goto();
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/\S/);
  });

  test('renders header, logo, navigation and footer', async ({ homePage }) => {
    await homePage.goto();
    await expect(homePage.header).toBeVisible();
    await expect(homePage.logo).toBeVisible();
    await expect(homePage.mainNav).toBeVisible();
    await expect(homePage.footer).toBeVisible();
  });

  test('search field and minicart are usable', async ({ homePage }) => {
    await homePage.goto();
    await homePage.revealSearch();
    await expect(homePage.searchInput).toBeEditable();
    await expect(homePage.minicartToggle).toBeVisible();
  });
});
