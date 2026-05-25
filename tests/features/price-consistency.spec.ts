/**
 * Price consistency: verifies the product price is identical across
 * PDP → minicart → cart page subtotal.
 *
 * Silent price regressions (tax config changes, price rules firing
 * only on certain pages) are invisible to smoke tests but caught here.
 *
 * Note: checkout order summary is intentionally excluded — the custom
 * checkout collapses its totals block by default, making the subtotal
 * locator unreliable without first expanding it. Cart subtotal is the
 * last meaningful cross-check before the order is placed.
 */
import { test, expect } from '../../fixtures';
import { openMinicart, clearCart } from '../../helpers/cart';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;

test.describe('Price consistency — PDP → minicart → cart', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.setTimeout(90_000);

  test('product price is consistent from PDP through cart subtotal', async ({
    productPage, cartPage, page,
  }) => {
    await clearCart(page);
    await productPage.goto(SIMPLE_URL_KEY!);

    // ── 1. Capture price on PDP ───────────────────────────────────────────────
    await expect(productPage.price).toBeVisible();
    const pdpPriceText = await productPage.price.innerText();
    const priceMatch = pdpPriceText.match(/[\d,]+\.?\d*/);
    expect(priceMatch).toBeTruthy();
    const priceValue = priceMatch![0]; // e.g. "34.00"

    await productPage.addToCart();

    // ── 2. Verify price in minicart ───────────────────────────────────────────
    await openMinicart(page);
    const minicartPrice = page.locator(
      '.minicart-items .price-excluding-tax .price, .minicart-items .price',
    ).first();
    await expect(minicartPrice).toBeVisible({ timeout: 10_000 });
    const minicartPriceText = await minicartPrice.innerText();
    expect(minicartPriceText).toContain(priceValue);

    // ── 3. Verify subtotal on cart page ───────────────────────────────────────
    await cartPage.goto();
    await expect(cartPage.subtotal).toBeVisible();
    const cartSubtotalText = await cartPage.subtotal.innerText();
    expect(cartSubtotalText).toContain(priceValue);
  });
});
