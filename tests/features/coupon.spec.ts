import { test, expect } from '../../fixtures';
import { applyCoupon, clearCart } from '../../helpers/cart';
import { waitForLoader } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;
const COUPON_CODE = process.env.TEST_COUPON_CODE;

test.describe('Cart — Coupon codes', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.skip(!COUPON_CODE, 'Set TEST_COUPON_CODE in .env to enable coupon tests');

  test.beforeEach(async ({ productPage, cartPage, page }) => {
    await clearCart(page);
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
    await cartPage.goto();
  });

  test('apply valid coupon shows discount row in summary', async ({ page, cartPage }) => {
    await applyCoupon(page, COUPON_CODE!);
    await expect(cartPage.discountRow).toBeVisible({ timeout: 10_000 });
  });

  test('remove coupon hides discount row', async ({ page, cartPage }) => {
    await applyCoupon(page, COUPON_CODE!);
    await expect(cartPage.discountRow).toBeVisible({ timeout: 10_000 });

    await cartPage.couponCancelButton.click();
    await waitForLoader(page);
    await expect(cartPage.discountRow).not.toBeVisible({ timeout: 10_000 });
  });

  test('invalid coupon code shows error message', async ({ page }) => {
    await applyCoupon(page, 'INVALIDCOUPONXYZ999');
    const errorMsg = page.locator('.message-error, .messages .message.message-error').first();
    await expect(errorMsg).toBeVisible({ timeout: 10_000 });
  });
});
