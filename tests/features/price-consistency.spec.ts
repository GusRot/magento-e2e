/**
 * Price consistency: verifies the product price is identical across
 * PDP → minicart → cart page → checkout order summary.
 *
 * Silent price regressions (tax config changes, price rules firing
 * only on certain pages) are invisible to smoke tests but caught here.
 */
import { test, expect } from '../../fixtures';
import { openMinicart, clearCart } from '../../helpers/cart';
import { waitForPageReady } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;

test.describe('Price consistency — PDP → minicart → cart → checkout', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.setTimeout(90_000);

  test('product price is consistent from PDP through checkout summary', async ({
    productPage, cartPage, checkoutPage, page,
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

    // ── 4. Verify subtotal in checkout order summary ──────────────────────────
    await checkoutPage.goto();
    const checkoutSubtotal = page.locator(
      '.opc-block-summary .totals.sub .price, .table-totals .totals.sub .price',
    ).first();
    await expect(checkoutSubtotal).toBeVisible({ timeout: 20_000 });
    const checkoutSubtotalText = await checkoutSubtotal.innerText();
    expect(checkoutSubtotalText).toContain(priceValue);
  });
});
