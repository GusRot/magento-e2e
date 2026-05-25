import { test, expect } from '../../fixtures';

/**
 * Set CATEGORY_URL_KEY in .env to a valid category URL key in your Magento install.
 * Example: CATEGORY_URL_KEY=accessories
 */
const CATEGORY_URL_KEY = process.env.CATEGORY_URL_KEY;

test.describe('Category page', () => {
  test.skip(!CATEGORY_URL_KEY, 'Set CATEGORY_URL_KEY in .env to enable category tests');

  test('opens and renders product grid', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);

    await expect(categoryPage.pageTitle).toBeVisible();
    await expect(categoryPage.productGrid).toBeVisible();
    await expect(categoryPage.productItems.first()).toBeVisible();
  });

  test('displays at least one product', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);

    const count = await categoryPage.productItems.count();
    expect(count).toBeGreaterThan(0);
  });

  test('has a working toolbar', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    await expect(categoryPage.toolbar).toBeVisible();
  });

  test('first product link navigates to a PDP', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);

    const firstLink = categoryPage.firstProductLink;
    const href = await firstLink.getAttribute('href');
    expect(href).toBeTruthy();

    await firstLink.click();
    await categoryPage.page.waitForLoadState('domcontentloaded');

    // PDP URL should end in .html
    await expect(categoryPage.page).toHaveURL(/.html/);

    // There should be an H1 with the product name
    await expect(categoryPage.page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
