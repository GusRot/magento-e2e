import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class CartPage extends BasePage {
  get cartTable(): Locator {
    return this.page.locator('#shopping-cart-table');
  }

  get cartItems(): Locator {
    return this.cartTable.locator('tbody.cart.item');
  }

  get orderSummary(): Locator {
    return this.page.locator('.cart-summary').first();
  }

  get subtotal(): Locator {
    return this.page.locator('#cart-totals .totals.sub .price').first();
  }

  get proceedToCheckoutButton(): Locator {
    return this.page.locator('button[data-role="proceed-to-checkout"]').first();
  }

  get emptyCartMessage(): Locator {
    return this.page.locator('.cart-empty');
  }

  get qtyInput(): Locator {
    return this.cartTable.locator('input.qty').first();
  }

  get updateButton(): Locator {
    return this.page.locator('.cart.main.actions .action.update');
  }

  get couponCancelButton(): Locator {
    return this.page.locator('#block-discount button.action.cancel');
  }

  /** Themes that override the totals template may drop the `discount` class. */
  get discountRow(): Locator {
    return this.page.locator('#cart-totals tr.totals:has(th:has-text("Discount"))').first();
  }

  async goto() {
    return this.open('/checkout/cart');
  }
}
