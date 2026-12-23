import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class SearchResultsPage extends BasePage {
  get resultItems(): Locator {
    return this.page.locator('.column.main .product-item');
  }

  get noResultsMessage(): Locator {
    return this.page.locator('.column.main .message.notice');
  }
}
