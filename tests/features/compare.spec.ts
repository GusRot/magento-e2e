import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { NO_CATEGORY } from '../../helpers/navigation';
import { clickAndConfirm, open, waitForMessage } from '../../helpers/magento-waits';

/** Runs as a guest: the list lives in the session, so nothing is left behind. */
test('products can be compared and removed from the comparison', async ({ categoryPage, page }) => {
  test.skip(!env.categoryUrlKey, NO_CATEGORY);
  test.skip(!env.compareEnabled, 'Product comparison is disabled on this store');

  await categoryPage.goto(env.categoryUrlKey);
  const urls = await categoryPage.productLinks
    .evaluateAll(links => (links as HTMLAnchorElement[]).slice(0, 2).map(link => link.href));
  test.skip(urls.length < 2, 'The category has fewer than two products');

  for (const url of urls) {
    await open(page, url);
    const compare = page.locator('.product-info-main .action.tocompare');
    test.skip(await compare.count() === 0, 'This theme has no compare link');
    await compare.click();
    await waitForMessage(page);
  }

  await open(page, '/catalog/product_compare/');
  const products = page.locator('.table-comparison .cell.product.info');
  await expect(products).toHaveCount(2);

  await clickAndConfirm(page, page.locator('.table-comparison .action.delete').first());
  await expect(products).toHaveCount(1, { timeout: 20_000 });
});
