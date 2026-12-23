import { test, expect } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';

test.describe('Checkout without placing an order', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);

  test('guest reaches the payment step', async ({ productPage, cartPage, checkoutPage, page }) => {
    test.skip(!env.guestCheckout, 'Guest checkout is disabled on this store');
    test.setTimeout(180_000);

    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await cartPage.goto();
    await cartPage.proceedToCheckoutButton.click();
    await page.waitForURL(url => !url.pathname.includes('/cart'));
    await checkoutPage.goto();

    await checkoutPage.emailField.fill(env.guestEmail);
    await checkoutPage.fillShippingAddress(env.address);
    await checkoutPage.selectFirstShippingMethod();
    await checkoutPage.continueToPayment();
    await expect(page.locator('.payment-method').first()).toBeVisible({ timeout: 20_000 });
  });

  test('customer reaches the shipping step', { tag: '@writes' }, async ({ page, productPage, checkoutPage }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    await login(page);
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await checkoutPage.goto();
    await expect(checkoutPage.savedAddress.or(checkoutPage.shippingForm).first()).toBeVisible();
  });
});
