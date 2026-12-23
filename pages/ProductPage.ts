import { Locator, expect } from '@playwright/test';
import { waitForMessage } from '../helpers/magento-waits';
import { productPath } from '../helpers/navigation';
import { BasePage } from './BasePage';

export class ProductPage extends BasePage {
  get pageTitle(): Locator {
    return this.page.getByRole('heading', { level: 1 }).first();
  }

  get price(): Locator {
    return this.page.locator('.product-info-main [data-price-type="finalPrice"] .price:visible, .product-info-main .price:visible').first();
  }

  get addToCartButton(): Locator {
    return this.page.locator('#product-addtocart-button');
  }

  get gallery(): Locator {
    return this.page.locator('.product.media').first();
  }

  /** Configurable options, rendered as swatches or as dropdowns. */
  get configurableOptions(): Locator {
    return this.page.locator('.swatch-attribute, select.super-attribute-select');
  }

  /** Pick the first available value of every configurable option. */
  async selectFirstOptions(): Promise<void> {
    await this.configurableOptions.first().waitFor({ state: 'visible' });
    for (const option of await this.configurableOptions.all()) {
      if (await option.evaluate(el => el.tagName === 'SELECT')) {
        await option.selectOption({ index: 1 });
        continue;
      }
      const dropdown = option.locator('select.swatch-select');
      if (await dropdown.count()) {
        await dropdown.selectOption({ index: 1 });
      } else {
        await option.locator('.swatch-option:not(.disabled)').first().click();
      }
    }
  }

  async addToCart(): Promise<void> {
    await expect(this.addToCartButton).toBeEnabled({ timeout: 15_000 });
    await this.addToCartButton.click();
    await waitForMessage(this.page, 'success', 30_000);
  }

  async goto(urlKey: string) {
    return this.open(productPath(urlKey));
  }
}
