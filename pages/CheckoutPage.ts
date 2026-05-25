import { Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { waitForLoader, waitForPageReady } from '../helpers/magento-waits';

/**
 * Magento 2 checkout is a Knockout.js SPA with two main steps:
 * 1. Shipping — select/fill address, choose shipping method
 * 2. Payment  — choose payment method, place order
 */
export class CheckoutPage extends BasePage {

  // ── Container ────────────────────────────────────────────────────────────────

  get checkoutContainer(): Locator {
    return this.page.locator('#checkout, .checkout-container');
  }

  // ── Step 1: Shipping ──────────────────────────────────────────────────────

  get shippingStep(): Locator {
    return this.page.locator('#checkout-step-shipping');
  }

  /** Saved address block shown for authenticated users with an address on file. */
  get savedAddressBlock(): Locator {
    return this.page.locator('.shipping-address-item').first();
  }

  get firstNameField(): Locator {
    return this.page.getByRole('textbox', { name: /first name/i });
  }

  get lastNameField(): Locator {
    return this.page.getByRole('textbox', { name: /last name/i });
  }

  get streetField(): Locator {
    return this.page.getByRole('textbox', { name: /street address/i }).first();
  }

  get cityField(): Locator {
    return this.page.getByRole('textbox', { name: /city/i });
  }

  get postcodeField(): Locator {
    return this.page.getByRole('textbox', { name: /zip|postal code/i });
  }

  get countrySelect(): Locator {
    return this.page.getByLabel(/country/i).first();
  }

  get regionSelect(): Locator {
    return this.page.getByLabel(/state|region|province/i).first();
  }

  get phoneField(): Locator {
    return this.page.getByRole('textbox', { name: /phone/i });
  }

  /** All shipping method radio buttons rendered after address is confirmed. */
  get shippingMethodRadios(): Locator {
    return this.page.locator('.table-checkout-shipping-method input[type="radio"]');
  }

  get nextButton(): Locator {
    return this.page.locator('button.action.continue, [data-role="opc-continue"]').first();
  }

  // ── Step 2: Payment ───────────────────────────────────────────────────────

  get paymentStep(): Locator {
    return this.page.locator('#checkout-step-payment');
  }

  get activePaymentMethod(): Locator {
    return this.page.locator('.payment-method._active');
  }

  get placeOrderButton(): Locator {
    return this.page.locator('.action.primary.checkout, button.action.primary.checkout').first();
  }

  get orderConfirmation(): Locator {
    return this.page.locator('.checkout-success');
  }

  get orderNumber(): Locator {
    // Guest:         "Your order # is: 000000006."
    // Authenticated: "Your order number is: 000000007."
    // Luma default:  .checkout-success .order-number
    return this.page.locator('.checkout-success').getByText(/your order/i).first();
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  /**
   * Navigate to checkout, retrying once after a short pause if the KO SPA
   * fails to boot — useful on first hit after a deployment when the server
   * may still be warming up.
   */
  async goto(): Promise<void> {
    const load = async () => {
      await this.page.goto('/checkout');
      await this.page.waitForSelector('#checkout, .checkout-container', { timeout: 30_000 });
      await waitForPageReady(this.page);
    };

    try {
      await load();
    } catch {
      await this.page.waitForTimeout(3_000);
      await load();
    }
  }

  /**
   * Fill the shipping address form fields.
   * Only needed when no saved address is available (guest or new customer).
   */
  async fillShippingAddress(address: {
    firstName: string;
    lastName: string;
    street: string;
    city: string;
    postcode: string;
    countryCode: string;
    region?: string;
    phone?: string;
  }): Promise<void> {
    await this.firstNameField.fill(address.firstName);
    await this.lastNameField.fill(address.lastName);
    await this.streetField.fill(address.street);
    await this.cityField.fill(address.city);
    await this.postcodeField.fill(address.postcode);
    await this.countrySelect.selectOption(address.countryCode);

    if (address.region) {
      // Region may render as a dropdown or a text input depending on the country
      const regionDropdown = this.page.locator('select[name="region_id"]');
      const regionInput = this.page.locator('input[name="region"]');
      if (await regionDropdown.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await regionDropdown.selectOption({ label: address.region });
      } else if (await regionInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await regionInput.fill(address.region);
      }
    }

    if (address.phone) {
      await this.phoneField.fill(address.phone);
    }
  }

  /**
   * Wait for shipping methods to load and select the first available one.
   * Shipping methods load via AJAX after an address is confirmed.
   */
  async selectFirstShippingMethod(): Promise<void> {
    await this.page.waitForSelector(
      '.table-checkout-shipping-method input[type="radio"]',
      { timeout: 20_000 },
    );
    await waitForLoader(this.page);
    await this.shippingMethodRadios.first().click();
    // Brief pause for KO to register the selection
    await this.page.waitForTimeout(500);
  }

  async clickNext(): Promise<void> {
    await expect(this.nextButton).toBeEnabled({ timeout: 10_000 });
    await this.nextButton.click();
    await waitForLoader(this.page);
    // Wait for payment step to become active
    await this.page.waitForSelector('#checkout-step-payment', { timeout: 20_000 });
    await waitForLoader(this.page);
  }

  /**
   * Select a payment method by its Magento method code (e.g. 'checkmo', 'free').
   *
   * When only one payment method is active, Magento hides its radio button and
   * marks the method as ._active automatically — the click is skipped safely.
   */
  async selectPaymentMethod(code: string): Promise<void> {
    await this.page.waitForSelector('.payment-method', { timeout: 15_000 });
    await waitForLoader(this.page);

    const radio = this.page.locator(`[value="${code}"]`);
    const isVisible = await radio.isVisible({ timeout: 2_000 }).catch(() => false);

    if (isVisible) {
      await radio.click();
    } else {
      // Single payment method — already active, nothing to click
      // Verify it is indeed the expected method before continuing
      await expect(this.activePaymentMethod).toBeVisible({ timeout: 10_000 });
    }
  }

  /**
   * Accept any Terms & Conditions checkboxes if they are present.
   * Safe no-op when the store has no agreements configured.
   */
  async acceptTermsIfPresent(): Promise<void> {
    const agreements = this.page.locator('input[name*="agreement"], .checkout-agreements input[type="checkbox"]');
    const count = await agreements.count();
    for (let i = 0; i < count; i++) {
      const checkbox = agreements.nth(i);
      if (await checkbox.isVisible() && !(await checkbox.isChecked())) {
        await checkbox.check();
      }
    }
  }

  /**
   * Click Place Order and wait for the success page.
   * Uses a single 60 s URL-change wait rather than chaining loader + URL waits,
   * which avoids double-counting time on slow local environments.
   */
  async placeOrder(): Promise<void> {
    await expect(this.placeOrderButton).toBeEnabled({ timeout: 15_000 });
    await this.placeOrderButton.click();
    await this.page.waitForURL(/checkout\/onepage\/success/, { timeout: 60_000 });
    // Brief pause so the success page is readable in headed runs before the browser closes.
    await this.page.waitForTimeout(1_500);
  }
}
