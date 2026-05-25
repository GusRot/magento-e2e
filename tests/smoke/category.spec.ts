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

test.describe('Category — sorting & view modes', () => {
  test.skip(!CATEGORY_URL_KEY, 'Set CATEGORY_URL_KEY in .env to enable category tests');

  test('sort by price updates URL', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    await categoryPage.sortSelect.selectOption('price');
    await categoryPage.page.waitForURL(/product_list_order=price/, { timeout: 15_000 });
    await expect(categoryPage.page).toHaveURL(/product_list_order=price/);
  });

  test('sort by name updates URL', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    await categoryPage.sortSelect.selectOption('name');
    await categoryPage.page.waitForURL(/product_list_order=name/, { timeout: 15_000 });
    await expect(categoryPage.page).toHaveURL(/product_list_order=name/);
  });

  test('list view mode toggle updates URL', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    const listLink = categoryPage.listModeLink;
    const isVisible = await listLink.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!isVisible) {
      test.skip(true, 'List view mode toggle not present on this category');
      return;
    }
    await listLink.click();
    await categoryPage.page.waitForURL(/product_list_mode=list/, { timeout: 15_000 });
    await expect(categoryPage.page).toHaveURL(/product_list_mode=list/);
  });

  test('layered navigation filters are visible', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    const isVisible = await categoryPage.layeredNav.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!isVisible) {
      test.skip(true, 'No layered nav on this category');
      return;
    }
    await expect(categoryPage.layeredNav).toBeVisible();
    // At least one filter option should be present
    const filterItems = categoryPage.page.locator('.sidebar-main .filter-options-item, #layered-filter-block .filter-options-item');
    await expect(filterItems.first()).toBeVisible();
  });
});
