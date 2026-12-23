import { test, expect } from '../../fixtures';
import { getMinicartCount } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { NO_CONFIGURABLE, NO_SIMPLE } from '../../helpers/navigation';

test.describe('Simple product', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);

  test('renders name, price, gallery and add to cart', async ({ productPage }) => {
    await productPage.goto(env.simpleUrlKey);
    await expect(productPage.pageTitle).toBeVisible();
    await expect(productPage.price).toContainText(/\d/);
    await expect(productPage.gallery).toBeVisible();
    await expect(productPage.addToCartButton).toBeVisible();
  });

  test('add to cart shows a message and updates the minicart', async ({ productPage, page }) => {
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await expect.poll(() => getMinicartCount(page)).toBeGreaterThan(0);
  });
});

test.describe('Configurable product', () => {
  test.skip(!env.configurableUrlKey, NO_CONFIGURABLE);

  test('requires its options before adding to cart', async ({ productPage, page }) => {
    await productPage.goto(env.configurableUrlKey);
    await expect(productPage.configurableOptions.first()).toBeVisible();

    await productPage.addToCartButton.click();
    await expect(page.locator('#product_addtocart_form .mage-error:visible').first()).toBeVisible();

    await productPage.selectFirstOptions();
    await productPage.addToCart();
    await expect.poll(() => getMinicartCount(page)).toBeGreaterThan(0);
  });
});
