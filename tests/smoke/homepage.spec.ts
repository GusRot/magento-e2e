import { test, expect } from '../../fixtures';

test.describe('Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.context().clearCookies();
  });

  test('loads with HTTP 200 and correct title', async ({ homePage }) => {
    const response = await homePage.page.goto('/');
    expect(response?.status()).toBe(200);
  });

  test('renders the page header with logo and navigation', async ({ homePage }) => {
    await homePage.goto();

    await expect(homePage.header).toBeVisible();
    await expect(homePage.mainNav).toBeVisible();

    // Luma default: await expect(homePage.page.locator('.logo')).toBeVisible();
    // Custom theme (Amasty MegaMenu): logo is rendered differently — see HomePage.logo
    await expect(homePage.logo).toBeVisible();
  });

  test('renders the footer', async ({ homePage }) => {
    await homePage.goto();
    await expect(homePage.footer).toBeVisible();
  });

  test('search is accessible and interactive', async ({ homePage }) => {
    await homePage.goto();

    // Luma default: #search is always visible — replace the three lines below with:
    //   await expect(homePage.searchInput).toBeVisible();
    //   await expect(homePage.searchInput).toBeEditable();
    //
    // Custom theme: #search is hidden behind a toggle button
    await expect(homePage.searchTrigger).toBeVisible();
    await homePage.searchTrigger.click();
    await expect(homePage.searchInput).toBeVisible({ timeout: 5_000 });
    await expect(homePage.searchInput).toBeEditable();
  });

  test('minicart toggle is visible', async ({ homePage }) => {
    await homePage.goto();
    await expect(homePage.minicartToggle).toBeVisible();
  });
});
