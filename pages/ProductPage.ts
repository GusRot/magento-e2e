import { Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { waitForLoader, waitForMessage } from '../helpers/magento-waits';

export class ProductPage extends BasePage {
  get pageTitle(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get price(): Locator {
    return this.page.locator('.product-info-price .price').first();
  }

  get addToCartButton(): Locator {
    return this.page.locator('#product-addtocart-button');
  }

  get productForm(): Locator {
    return this.page.locator('#product_addtocart_form');
  }

  get gallery(): Locator {
    // Both .product.media and .gallery-placeholder exist in the DOM simultaneously.
    // Use .first() to avoid strict-mode violations from the multi-element match.
    return this.page.locator('.product.media, .gallery-placeholder').first();
  }

  get description(): Locator {
    return this.page.locator('.product.attribute.description, #description');
  }

  // ── Configurable product swatches ─────────────────────────────────────────

  /** All swatch attribute containers (e.g. Size, Color). */
  get swatchAttributes(): Locator {
    return this.page.locator('.swatch-attribute');
  }

  /**
   * Select a swatch option by its label text.
   * Works for both visual swatches and text swatches.
   * Example: selectSwatch('Size', 'M')
   */
  async selectSwatch(attributeLabel: string, optionLabel: string): Promise<void> {
    const attribute = this.page
      .locator('.swatch-attribute')
      .filter({ has: this.page.locator(`.swatch-attribute-name:has-text("${attributeLabel}")`) });

    const option = attribute.locator(
      `.swatch-option[option-label="${optionLabel}"], .swatch-option[aria-label="${optionLabel}"]`,
    ).first();

    await expect(option).toBeVisible({ timeout: 8_000 });
    await option.click();
  }

  /**
   * Select a dropdown (select element) option by attribute label and option text.
   * Used for configurable attributes rendered as <select>.
   */
  async selectDropdownOption(attributeLabel: string, optionText: string): Promise<void> {
    const select = this.page.getByLabel(attributeLabel, { exact: false });
    await select.selectOption({ label: optionText });
  }

  // ── Cart ──────────────────────────────────────────────────────────────────

  async addToCart(): Promise<void> {
    await expect(this.addToCartButton).toBeEnabled({ timeout: 10_000 });
    await this.addToCartButton.click();
    await waitForLoader(this.page);
    await waitForMessage(this.page, 'success', 10_000);
  }

  async goto(urlKey: string): Promise<void> {
    await super.goto(`/${urlKey}.html`);
  }
}
