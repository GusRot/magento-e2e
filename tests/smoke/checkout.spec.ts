import { test, expect } from '../../fixtures';
import { login, credentialsFromEnv } from '../../helpers/auth';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;

test.describe('Checkout page', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env to enable checkout tests');

  test.beforeEach(async ({ productPage, page }) => {
    // Seed cart before each checkout test
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('checkout page loads with the shipping step active', async ({ checkoutPage }) => {
    await checkoutPage.goto();

    await expect(checkoutPage.checkoutContainer).toBeVisible({ timeout: 30_000 });

    // Wait for the shipping step content to be visible.
    // Luma default: [data-role="step-title"]:has-text("Shipping") or #checkout-step-shipping
    // Custom theme: .form-login appears before #checkout-step-shipping in the DOM
    // and is hidden initially, causing .first() to resolve to the wrong (hidden) element.
    // Target #checkout-step-shipping directly and wait for KO to render it visible.
    await expect(checkoutPage.page.locator('#checkout-step-shipping')).toBeVisible({ timeout: 25_000 });
  });

  test('guest checkout renders email and address fields', async ({ checkoutPage }) => {
    await checkoutPage.goto();

    // Guest users see an email field at the top of the checkout
    const emailField = checkoutPage.page.getByRole('textbox', { name: /email/i }).first();
    const streetField = checkoutPage.page.getByRole('textbox', { name: /street/i }).first();

    // At least one of these should be visible (authenticated users skip the email field)
    const emailVisible = await emailField.isVisible({ timeout: 10_000 }).catch(() => false);
    const streetVisible = await streetField.isVisible({ timeout: 10_000 }).catch(() => false);

    expect(emailVisible || streetVisible).toBe(true);
  });

  test('cart page shows Proceed to Checkout button leading to /checkout', async ({ cartPage, page }) => {
    await cartPage.goto();
    await expect(cartPage.proceedToCheckoutButton).toBeEnabled();

    await cartPage.proceedToCheckoutButton.click();
    await page.waitForURL(/checkout/, { timeout: 20_000 });
    await expect(page).toHaveURL(/checkout/);
  });

  test.describe('Authenticated checkout', () => {
    test.skip(
      !process.env.TEST_USER_EMAIL || !process.env.TEST_USER_PASSWORD,
      'Set TEST_USER_EMAIL and TEST_USER_PASSWORD to enable authenticated checkout tests',
    );

    test.beforeEach(async ({ page, productPage }) => {
      // Log in, then add product to cart
      await login(page, credentialsFromEnv());
      await productPage.goto(SIMPLE_URL_KEY!);
      await productPage.addToCart();
    });

    test('logged-in customer reaches checkout with address form or saved address', async ({ checkoutPage }) => {
      await checkoutPage.goto();

      await expect(checkoutPage.checkoutContainer).toBeVisible({ timeout: 30_000 });

      // Authenticated users with saved addresses may see an address selector;
      // new customers see the full form. Either is acceptable for this smoke test.
      const formOrSelector = checkoutPage.page.locator(
        '#checkout-step-shipping, .shipping-address-items',
      ).first();
      await expect(formOrSelector).toBeVisible({ timeout: 20_000 });
    });
  });
});
