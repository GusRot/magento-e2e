import { test, expect } from '../../fixtures';

/**
 * Set these in .env to point at real products in your Magento catalog:
 *   PRODUCT_SIMPLE_URL_KEY=my-simple-product
 *   PRODUCT_CONFIGURABLE_URL_KEY=my-configurable-product
 */
const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;
const CONFIGURABLE_URL_KEY = process.env.PRODUCT_CONFIGURABLE_URL_KEY;

test.describe('Product Detail Page — Simple product', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env to enable this test');

  test('renders product name, price, and add-to-cart button', async ({ productPage }) => {
    await productPage.goto(SIMPLE_URL_KEY!);

    await expect(productPage.pageTitle).toBeVisible();
    await expect(productPage.price).toBeVisible();
    await expect(productPage.addToCartButton).toBeVisible();
  });

  test('product gallery is visible', async ({ productPage }) => {
    await productPage.goto(SIMPLE_URL_KEY!);
    await expect(productPage.gallery).toBeVisible();
  });

  test('add simple product to cart shows success message', async ({ productPage, page }) => {
    await productPage.goto(SIMPLE_URL_KEY!);

    // Capture the minicart counter before adding
    const counterBefore = await page.locator('.minicart-wrapper .counter-number').first()
      .innerText()
      .catch(() => '0');

    await productPage.addToCart();

    await expect(productPage.successMessage).toBeVisible();

    // Counter should have incremented
    const counterAfter = await page.locator('.minicart-wrapper .counter-number').first()
      .innerText()
      .catch(() => '0');

    expect(Number(counterAfter)).toBeGreaterThan(Number(counterBefore) || 0);
  });
});

test.describe('Product Detail Page — Configurable product', () => {
  test.skip(!CONFIGURABLE_URL_KEY, 'Set PRODUCT_CONFIGURABLE_URL_KEY in .env to enable this test');

  test('renders swatch options', async ({ productPage }) => {
    await productPage.goto(CONFIGURABLE_URL_KEY!);

    await expect(productPage.swatchAttributes).toBeVisible();
  });

});
