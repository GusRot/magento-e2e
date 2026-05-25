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

  // List view mode is disabled on this store — grid only.
  // Restore this test if list view is ever enabled.
  // test('list view mode toggle updates URL', async ({ categoryPage }) => {
  //   await categoryPage.goto(CATEGORY_URL_KEY!);
  //   const listLink = categoryPage.listModeLink;
  //   await listLink.click();
  //   await categoryPage.page.waitForURL(/product_list_mode=list/, { timeout: 15_000 });
  //   await expect(categoryPage.page).toHaveURL(/product_list_mode=list/);
  // });

  test('layered navigation filters are visible', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    const isVisible = await categoryPage.layeredNav.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!isVisible) {
      test.skip(true, 'No layered nav on this category');
      return;
    }
    await expect(categoryPage.layeredNav).toBeVisible();
    const filterItems = categoryPage.page.locator('.sidebar-main .filter-options-item, #layered-filter-block .filter-options-item');
    await expect(filterItems.first()).toBeVisible();
  });

  test('applying a layered nav filter updates the URL', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);
    const isVisible = await categoryPage.layeredNav.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!isVisible) {
      test.skip(true, 'No layered nav on this category');
      return;
    }

    // Click the first filter option link (any attribute — price, category, size, etc.)
    const filterLink = categoryPage.page.locator(
      '.filter-options-content .item a, .filter-options-content a',
    ).first();

    const linkVisible = await filterLink.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!linkVisible) {
      // Filter options may be inside a collapsed accordion — try opening first
      const filterTitle = categoryPage.page.locator('.filter-options-item .filter-options-title').first();
      if (await filterTitle.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await filterTitle.click();
        await categoryPage.page.waitForTimeout(400);
      }
    }

    const href = await filterLink.getAttribute('href');
    expect(href).toBeTruthy();
    await filterLink.click();
    await categoryPage.page.waitForLoadState('domcontentloaded');

    // URL should differ from the base category URL (contains filter param)
    await expect(categoryPage.page).not.toHaveURL(`/${CATEGORY_URL_KEY}.html`);
    // Products should still be shown
    await expect(categoryPage.productItems.first()).toBeVisible({ timeout: 10_000 });
  });

  test('items per page selector updates URL', async ({ categoryPage }) => {
    await categoryPage.goto(CATEGORY_URL_KEY!);

    const limiter = categoryPage.page.locator('select#limiter, .toolbar-limiter select').first();
    const limiterVisible = await limiter.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!limiterVisible) {
      test.skip(true, 'Items per page limiter not present on this category');
      return;
    }

    // Pick any option that differs from the currently selected one
    const options = limiter.locator('option');
    const count   = await options.count();
    if (count < 2) {
      test.skip(true, 'Only one limiter option available');
      return;
    }

    // Select the last option (typically the largest page size)
    const lastValue = await options.nth(count - 1).getAttribute('value');
    await limiter.selectOption(lastValue!);
    await categoryPage.page.waitForURL(/product_list_limit=/, { timeout: 15_000 });
    await expect(categoryPage.page).toHaveURL(/product_list_limit=/);
  });
});
