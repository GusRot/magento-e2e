/** Places real orders with an offline payment method. Full mode only. */
import { test, expect } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { clearCart } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';
import type { CheckoutPage } from '../../pages/CheckoutPage';

async function finishOrder(checkoutPage: CheckoutPage): Promise<void> {
  await checkoutPage.selectFirstShippingMethod();
  await checkoutPage.continueToPayment();
  await checkoutPage.selectPaymentMethod(env.paymentMethod);
  await checkoutPage.acceptTermsIfPresent();
  await checkoutPage.placeOrder();
  await expect(checkoutPage.orderConfirmation).toContainText(/\d{3,}/);
}

test.describe('Place an order', { tag: '@writes' }, () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);
  test.skip(!env.paymentEnabled, 'Check / Money order is disabled: set TEST_PAYMENT_METHOD to another offline method');
  test.setTimeout(240_000);

  test('as a customer', async ({ page, productPage, checkoutPage }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    await login(page);
    await clearCart(page);
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await checkoutPage.goto();
    await checkoutPage.ensureShippingAddress(env.address);
    await finishOrder(checkoutPage);
  });

  test('as a guest', async ({ productPage, checkoutPage }) => {
    test.skip(!env.guestCheckout, 'Guest checkout is disabled on this store');
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await checkoutPage.goto();
    await checkoutPage.emailField.fill(env.guestEmail);
    await checkoutPage.fillShippingAddress(env.address);
    await finishOrder(checkoutPage);
  });
});
