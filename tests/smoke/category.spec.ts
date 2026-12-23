import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { NO_CATEGORY } from '../../helpers/navigation';
import { appears, waitForPageReady } from '../../helpers/magento-waits';

test.describe('Category page', () => {
  test.skip(!env.categoryUrlKey, NO_CATEGORY);

  test.beforeEach(async ({ categoryPage }) => {
    await categoryPage.goto(env.categoryUrlKey);
  });

  test('renders title, toolbar and products', async ({ categoryPage }) => {
    await expect(categoryPage.pageTitle).toBeVisible();
    await expect(categoryPage.toolbar).toBeVisible();
    await expect(categoryPage.productItems.first()).toBeVisible();
  });

  test('every product card names and links to a product', async ({ categoryPage }) => {
    for (const card of await categoryPage.productItems.all()) {
      await expect(card).toContainText(/\S/);
      await expect(categoryPage.productLinks(card), 'Product card without a link').not.toHaveCount(0);
    }
  });

  test('clicking a product card opens its product page', async ({ categoryPage, productPage, page }) => {
    const href = await categoryPage.clickCard(categoryPage.productItems.first());
    await page.waitForURL(url => url.pathname === new URL(href).pathname);
    await expect(productPage.pageTitle).toBeVisible();
    await expect(page.locator('.product-info-main, #product_addtocart_form').first()).toBeAttached();
  });

  for (const order of ['price', 'name']) {
    test(`sorts by ${order}`, async ({ categoryPage, page }) => {
      test.skip(await categoryPage.sortSelect.locator(`option[value="${order}"]`).count() === 0, `Sorting by ${order} is disabled`);
      await categoryPage.sortSelect.selectOption(order);
      await page.waitForURL(new RegExp(`product_list_order=${order}`));
      await expect(categoryPage.productItems.first()).toBeVisible();
    });
  }

  test('switches to list mode', async ({ categoryPage, page }) => {
    test.skip(!(await appears(categoryPage.listModeLink)), 'List mode is disabled on this store');
    await categoryPage.listModeLink.click();
    await page.waitForURL(/product_list_mode=list/);
    await expect(page.locator('.products-list .product-item').first()).toBeVisible();
  });

  test('changes the number of products per page', async ({ categoryPage, page }) => {
    test.skip(!(await appears(categoryPage.limiter)), 'This category has no items-per-page selector');
    const other = await categoryPage.limiter.locator('option:not([selected])').last().getAttribute('value').catch(() => null);
    test.skip(!other, 'Only one page size is available');
    await categoryPage.limiter.selectOption(other!);
    await page.waitForURL(/product_list_limit=/);
    await expect(categoryPage.productItems.first()).toBeVisible();
  });

  test('applies a layered navigation filter', async ({ categoryPage, page }) => {
    test.skip(await categoryPage.filterTitles.count() === 0, 'This category has no filters');
    const link = page.locator('#narrow-by-list .filter-options-content a[href*="?"]');
    if (!(await link.first().isVisible())) {
      await categoryPage.filterTitles.first().click();
    }
    const visible = link.locator('visible=true').first();
    test.skip(!(await appears(visible)), 'The first filter has no plain link options');

    const before = page.url();
    await visible.click();
    await expect(page).not.toHaveURL(before);
    await waitForPageReady(page);
    await expect(categoryPage.productItems.first()).toBeVisible();
  });
});

test.describe('Category price filter', () => {
  test.skip(!env.categoryUrlKey, NO_CATEGORY);

  test('a malformed price value does not break the page', async ({ categoryPage }) => {
    const response = await categoryPage.goto(env.categoryUrlKey, '?price=abc-');
    expect(response?.status()).toBe(200);
    await expect(categoryPage.pageTitle).toBeVisible();
  });

  test('a price range only returns products inside it', async ({ categoryPage, page }) => {
    await categoryPage.goto(env.categoryUrlKey);
    const amounts = () => page.locator('.products.wrapper .product-item [data-price-type="finalPrice"]')
      .evaluateAll(els => els.map(el => Number(el.getAttribute('data-price-amount'))));

    const [first] = await amounts();
    test.skip(!first, 'No prices are shown on this category');
    const from = Math.floor(first);
    const to = from + 1;

    await categoryPage.goto(env.categoryUrlKey, `?price=${from}-${to}`);
    const filtered = await amounts();
    expect(filtered.length).toBeGreaterThan(0);
    for (const amount of filtered) {
      expect(amount).toBeGreaterThanOrEqual(from);
      expect(amount).toBeLessThanOrEqual(to);
    }
  });
});
