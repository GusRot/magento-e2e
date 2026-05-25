import { Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { waitForLoader, waitForPageReady } from '../helpers/magento-waits';

export class CartPage extends BasePage {
  get cartTable(): Locator {
    return this.page.locator('#shopping-cart-table, .cart.items');
  }

  get cartItems(): Locator {
    return this.page.locator('.cart.item, .item-info');
  }

  get orderSummary(): Locator {
    // Luma default: .cart-summary — this theme also renders #cart-totals, causing 2 matches.
    // Use .first() to avoid strict-mode violations when both elements are in the DOM.
    return this.page.locator('.cart-summary, #cart-totals').first();
  }

  get subtotal(): Locator {
    return this.page.locator('.totals.sub .price, [data-th="Subtotal"] .price').first();
  }

  get proceedToCheckoutButton(): Locator {
    // Luma default text: "Proceed to Checkout" → getByRole('button', { name: /proceed to checkout/i })
    // Custom theme: button text may differ; target by data-role to avoid text dependency
    return this.page.locator('button[data-role="proceed-to-checkout"]');
  }

  get emptyCartMessage(): Locator {
    return this.page.locator('.cart-empty');
  }

  // Coupon / discount section
  get couponSection(): Locator {
    return this.page.locator('#block-discount, .discount').first();
  }

  get couponField(): Locator {
    return this.page.locator('#coupon_code');
  }

  get couponApplyButton(): Locator {
    return this.page.locator('.discount button.action.apply, #discount-form button[type="submit"]').first();
  }

  get couponCancelButton(): Locator {
    return this.page.locator('#discount-cancel-button, .action.cancel.primary').first();
  }

  get discountRow(): Locator {
    return this.page.locator('.totals.discount, tr.totals.discount').first();
  }

  async goto(): Promise<void> {
    await super.goto('/checkout/cart');
  }

  async proceedToCheckout(): Promise<void> {
    await expect(this.proceedToCheckoutButton).toBeEnabled();
    await this.proceedToCheckoutButton.click();
    await this.page.waitForURL(/checkout/, { timeout: 20_000 });
  }

  async updateItemQty(productName: string, qty: number): Promise<void> {
    const row = this.page
      .locator('.cart.item')
      .filter({ has: this.page.locator(`[data-th="Item"] :has-text("${productName}")`) });

    await row.locator('[data-item-qty], input.qty').fill(String(qty));
    await row.getByRole('button', { name: /update/i }).click();
    await waitForLoader(this.page);
  }

  async removeItem(productName: string): Promise<void> {
    const row = this.page
      .locator('.cart.item')
      .filter({ has: this.page.locator(`[data-th="Item"] :has-text("${productName}")`) });

    await row.getByRole('link', { name: /remove/i }).click();
    await waitForPageReady(this.page);
  }
}
