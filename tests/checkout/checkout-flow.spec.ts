/**
 * Full end-to-end checkout flow tests.
 *
 * Covers: add to cart → checkout → shipping method → payment → place order → success.
 * Uses Check/Money Order (checkmo) as the payment method — no real card required.
 */
import { test, expect } from '../../fixtures';
import { login, credentialsFromEnv } from '../../helpers/auth';
import { clearCart } from '../../helpers/cart';
import { waitForPageReady } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;
const HAS_CREDENTIALS = !!(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD);

// ── Authenticated checkout ────────────────────────────────────────────────────

test.describe('Authenticated checkout — full flow', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');

  // The full flow (login + clear cart + add product + multi-step checkout)
  // needs more headroom than the default 60 s smoke timeout.
  test.setTimeout(120_000);

  // Retry once on failure — checkout KO SPA can time out on first hit after
  // a cold server start or deployment, but succeeds on the immediate retry.
  test.describe.configure({ retries: 1 });

  test.beforeEach(async ({ page, productPage }) => {
    await login(page, credentialsFromEnv());
    // Cart is stored server-side — clear it so each run starts with exactly 1 item.
    await clearCart(page);
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('place order — saved address, first shipping method, Check/Money Order', async ({ checkoutPage, page }) => {
    await checkoutPage.goto();

    // ── Shipping step ──────────────────────────────────────────────────────
    await expect(checkoutPage.shippingStep).toBeVisible({ timeout: 20_000 });

    // Authenticated users with a saved address see it pre-selected.
    // If no saved address exists the shipping form will be visible instead.
    const hasSavedAddress = await checkoutPage.savedAddressBlock
      .isVisible({ timeout: 5_000 })
      .catch(() => false);

    if (!hasSavedAddress) {
      await checkoutPage.fillShippingAddress({
        firstName:   process.env.TEST_SHIPPING_FIRSTNAME ?? 'Test',
        lastName:    process.env.TEST_SHIPPING_LASTNAME  ?? 'User',
        street:      process.env.TEST_SHIPPING_STREET    ?? '123 Main St',
        city:        process.env.TEST_SHIPPING_CITY      ?? 'Austin',
        postcode:    process.env.TEST_SHIPPING_POSTCODE  ?? '78701',
        countryCode: process.env.TEST_SHIPPING_COUNTRY   ?? 'US',
        region:      process.env.TEST_SHIPPING_STATE     ?? 'Texas',
        phone:       process.env.TEST_SHIPPING_PHONE     ?? '5125550100',
      });
    }

    // Select the first available shipping method (loads via AJAX)
    await checkoutPage.selectFirstShippingMethod();

    // ── Proceed to payment ─────────────────────────────────────────────────
    await checkoutPage.clickNext();
    await expect(checkoutPage.paymentStep).toBeVisible({ timeout: 20_000 });

    // ── Payment step ───────────────────────────────────────────────────────
    await checkoutPage.selectPaymentMethod('checkmo');
    await expect(checkoutPage.activePaymentMethod).toBeVisible();
    await checkoutPage.acceptTermsIfPresent();

    // ── Place order ────────────────────────────────────────────────────────
    await checkoutPage.placeOrder();

    // ── Verify success ─────────────────────────────────────────────────────
    await expect(page).toHaveURL(/checkout\/onepage\/success/, { timeout: 30_000 });
    await expect(checkoutPage.orderConfirmation).toBeVisible();
    await expect(checkoutPage.orderNumber).toBeVisible();

    const orderText = await checkoutPage.orderNumber.innerText();
    expect(orderText).toMatch(/\d+/);
  });
});

// ── Guest checkout ────────────────────────────────────────────────────────────

test.describe('Guest checkout — full flow', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');
  test.skip(
    !process.env.TEST_GUEST_EMAIL,
    'Set TEST_GUEST_EMAIL in .env to enable guest checkout tests',
  );
  test.describe.configure({ retries: 1 });

  test.setTimeout(120_000);

  test.beforeEach(async ({ page, productPage }) => {
    await page.context().clearCookies();
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('place order — guest, fill address, first shipping method, Check/Money Order', async ({ checkoutPage, page }) => {
    await checkoutPage.goto();

    // ── Shipping step ──────────────────────────────────────────────────────
    await expect(checkoutPage.shippingStep).toBeVisible({ timeout: 20_000 });

    // Guest checkout: fill email address at the top of the form.
    // Scope to #checkout-step-shipping to avoid the zero-width duplicate #customer-email
    // that the IWD extension injects elsewhere in the DOM (same pattern as the login page).
    const emailField = page.locator('#checkout-step-shipping input[type="email"]').first();
    await emailField.fill(process.env.TEST_GUEST_EMAIL!);

    await checkoutPage.fillShippingAddress({
      firstName:   process.env.TEST_SHIPPING_FIRSTNAME ?? 'Test',
      lastName:    process.env.TEST_SHIPPING_LASTNAME  ?? 'User',
      street:      process.env.TEST_SHIPPING_STREET    ?? '123 Main St',
      city:        process.env.TEST_SHIPPING_CITY      ?? 'Austin',
      postcode:    process.env.TEST_SHIPPING_POSTCODE  ?? '78701',
      countryCode: process.env.TEST_SHIPPING_COUNTRY   ?? 'US',
      region:      process.env.TEST_SHIPPING_STATE     ?? 'Texas',
      phone:       process.env.TEST_SHIPPING_PHONE     ?? '5125550100',
    });

    await checkoutPage.selectFirstShippingMethod();

    // ── Proceed to payment ─────────────────────────────────────────────────
    await checkoutPage.clickNext();
    await expect(checkoutPage.paymentStep).toBeVisible({ timeout: 20_000 });

    // ── Payment step ───────────────────────────────────────────────────────
    await checkoutPage.selectPaymentMethod('checkmo');
    await expect(checkoutPage.activePaymentMethod).toBeVisible();
    await checkoutPage.acceptTermsIfPresent();

    // ── Place order ────────────────────────────────────────────────────────
    await checkoutPage.placeOrder();

    // ── Verify success ─────────────────────────────────────────────────────
    await expect(page).toHaveURL(/checkout\/onepage\/success/, { timeout: 30_000 });
    await expect(checkoutPage.orderConfirmation).toBeVisible();
    await expect(checkoutPage.orderNumber).toBeVisible();

    const orderText = await checkoutPage.orderNumber.innerText();
    expect(orderText).toMatch(/\d+/);
  });
});
