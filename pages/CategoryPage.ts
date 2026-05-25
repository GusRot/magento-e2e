import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class CategoryPage extends BasePage {
  get pageTitle(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get productGrid(): Locator {
    // Amasty Infinite Scroll wraps .products-grid inside an amscroll-page div,
    // causing both .products-grid and .product-items to exist simultaneously.
    // Use .first() to avoid strict-mode violations.
    // Luma default: .products-grid — safe on vanilla Luma (single element)
    return this.page.locator('.products-grid, .product-items').first();
  }

  get productItems(): Locator {
    return this.page.locator('.product-item');
  }

  get firstProductLink(): Locator {
    return this.page.locator('.product-item-link').first();
  }

  get toolbar(): Locator {
    return this.page.locator('.toolbar.toolbar-products').first();
  }

  get layeredNav(): Locator {
    return this.page.locator('.sidebar-main .filter, #layered-filter-block');
  }

  get sortSelect(): Locator {
    return this.page.locator('#sorter, .toolbar-sorter select').first();
  }

  // The inactive view-mode link (the active one is a <strong>, not clickable as a link)
  get listModeLink(): Locator {
    return this.page.locator('a.modes-mode[data-value="list"], .mode-list:not(strong)').first();
  }

  async goto(urlKey: string): Promise<void> {
    await super.goto(`/${urlKey}.html`);
  }

  async openFirstProduct(): Promise<void> {
    await this.firstProductLink.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
