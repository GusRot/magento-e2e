import { Locator, expect } from '@playwright/test';
import type { Address } from '../helpers/env';
import { appears, waitForLoader, waitForPageReady } from '../helpers/magento-waits';
import { BasePage } from './BasePage';

export const CHECKOUT_SUCCESS_URL = /(checkout\/onepage|multishipping\/checkout)\/success/;

/** Luma checkout: a Knockout single-page app with a shipping and a payment step. */
export class CheckoutPage extends BasePage {
  get shippingStep(): Locator {
    return this.page.locator('#checkout-step-shipping');
  }

  get savedAddress(): Locator {
    return this.page.locator('.shipping-address-item').first();
  }

  get emailField(): Locator {
    return this.page.locator('#checkout-step-shipping input[type="email"]').first();
  }

  get shippingForm(): Locator {
    return this.page.locator('#co-shipping-form');
  }

  get shippingMethodRadios(): Locator {
    return this.page.locator('.table-checkout-shipping-method input[type="radio"]');
  }

  get nextButton(): Locator {
    return this.page.locator('#shipping-method-buttons-container button.continue');
  }

  get paymentStep(): Locator {
    return this.page.locator('#checkout-step-payment');
  }

  get activePaymentMethod(): Locator {
    return this.page.locator('.payment-method._active');
  }

  /** Scoped to the active method: the hidden minicart has a `.primary.checkout` button too. */
  get placeOrderButton(): Locator {
    return this.activePaymentMethod.locator('button.action.primary.checkout').first();
  }

  get orderConfirmation(): Locator {
    return this.page.locator('.checkout-success');
  }

  async goto(): Promise<void> {
    await this.page.goto('/checkout');
    // Boots slowly on a cold cache
    await expect(this.shippingStep, 'The checkout did not load').toBeVisible({ timeout: 60_000 });
    await waitForPageReady(this.page);
  }

  async fillShippingAddress(address: Address): Promise<void> {
    const field = (name: string) => this.shippingForm.locator(`[name="${name}"]`);

    await field('firstname').fill(address.firstName);
    await field('lastname').fill(address.lastName);
    await field('street[0]').fill(address.street);
    // Country first: it decides whether the region is a dropdown or a text field
    await field('country_id').selectOption(address.countryCode);
    if (await appears(field('region_id'), 3_000)) {
      await field('region_id').selectOption({ label: address.region });
    } else if (await field('region').isVisible()) {
      await field('region').fill(address.region);
    }
    await field('city').fill(address.city);
    await field('postcode').fill(address.postcode);
    await field('telephone').fill(address.phone);
    await field('telephone').blur();
  }

  /** Fill the address unless the customer already has a saved one. */
  async ensureShippingAddress(address: Address): Promise<void> {
    await expect(this.savedAddress.or(this.shippingForm).first()).toBeVisible({ timeout: 20_000 });
    if (!(await this.savedAddress.isVisible())) {
      await this.fillShippingAddress(address);
    }
  }

  async selectFirstShippingMethod(): Promise<void> {
    await expect(this.shippingMethodRadios.first(), 'No shipping method for the test address: check TEST_SHIPPING_*')
      .toBeVisible({ timeout: 30_000 });
    await waitForLoader(this.page);
    await this.shippingMethodRadios.first().check();
  }

  async continueToPayment(): Promise<void> {
    await this.nextButton.click();
    await expect(this.paymentStep).toBeVisible({ timeout: 30_000 });
    await waitForLoader(this.page);
  }

  /** Magento hides the radio and preselects the method when only one is available. */
  async selectPaymentMethod(code: string): Promise<void> {
    const radio = this.page.locator(`.payment-method input[name="payment[method]"][value="${code}"]`);
    await expect(radio, `Payment method "${code}" is not offered: set TEST_PAYMENT_METHOD`)
      .toBeAttached({ timeout: 20_000 });
    if (await radio.isVisible()) {
      await radio.check();
    }
    await waitForLoader(this.page);
    await expect(this.activePaymentMethod).toBeVisible();
  }

  /** Each payment method renders its own copy of the agreements; only the active one counts. */
  async acceptTermsIfPresent(): Promise<void> {
    for (const checkbox of await this.activePaymentMethod.locator('.checkout-agreements input[type="checkbox"]').all()) {
      await checkbox.check();
    }
  }

  async placeOrder(): Promise<void> {
    await expect(this.placeOrderButton).toBeEnabled({ timeout: 15_000 });
    await this.placeOrderButton.click();
    await this.page.waitForURL(CHECKOUT_SUCCESS_URL, { timeout: 90_000 });
  }
}
