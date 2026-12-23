import { test, expect } from '../../fixtures';
import { applyCoupon } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';
import { waitForPageReady } from '../../helpers/magento-waits';

test.describe('Coupons', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);

  test.beforeEach(async ({ productPage, cartPage }) => {
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await cartPage.goto();
  });

  test('an invalid code is rejected', async ({ cartPage, page }) => {
    await applyCoupon(page, 'INVALIDCOUPONXYZ999');
    await expect(cartPage.errorMessage).toBeVisible();
  });

  test('a valid code can be applied and removed', async ({ cartPage, page }) => {
    test.skip(!env.couponCode, 'Set TEST_COUPON_CODE to test a valid coupon');
    await applyCoupon(page, env.couponCode);
    await expect(cartPage.discountRow).toBeVisible();
    await cartPage.couponCancelButton.click();
    await waitForPageReady(page);
    await expect(cartPage.discountRow).toBeHidden();
  });
});
