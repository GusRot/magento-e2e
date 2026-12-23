import { Locator } from '@playwright/test';
import { categoryPath } from '../helpers/navigation';
import { BasePage } from './BasePage';

export class CategoryPage extends BasePage {
  get pageTitle(): Locator {
    return this.page.getByRole('heading', { level: 1 }).first();
  }

  get productItems(): Locator {
    return this.page.locator('.products.wrapper .product-item');
  }

  /** Product name links. Some themes wrap the card in the link instead of the name. */
  get productLinks(): Locator {
    return this.productItems.locator('a.product-item-link, a:has(.product-item-link)');
  }

  get firstProductLink(): Locator {
    return this.productLinks.first();
  }

  get toolbar(): Locator {
    return this.page.locator('.toolbar-products').first();
  }

  get layeredNav(): Locator {
    return this.page.locator('#layered-filter-block');
  }

  get filterTitles(): Locator {
    return this.page.locator('#narrow-by-list .filter-options-title');
  }

  get sortSelect(): Locator {
    return this.page.locator('#sorter').first();
  }

  /** The active mode is a <strong>; only the inactive one is a link. */
  get listModeLink(): Locator {
    return this.page.locator('a.modes-mode[data-value="list"]').first();
  }

  /** Rendered per toolbar (top and bottom); Luma shows only the bottom one. */
  get limiter(): Locator {
    return this.page.locator('select#limiter:visible').first();
  }

  async goto(urlKey: string, query = '') {
    return this.open(`${categoryPath(urlKey)}${query}`);
  }
}
