import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class SearchResultsPage extends BasePage {
  get pageTitle(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get resultItems(): Locator {
    return this.page.locator('.search.results .product-item, .catalogsearch-result-index .product-item');
  }

  get noResultsMessage(): Locator {
    return this.page.locator('.message.notice:has-text("search"), .search.no-results');
  }

  get searchSummary(): Locator {
    return this.page.locator('.search.found, .search-summary');
  }
}
