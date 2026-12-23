import { Locator, Page } from '@playwright/test';
import { env } from '../helpers/env';
import { open, waitForPageReady } from '../helpers/magento-waits';

/** Header, messages and navigation shared by every storefront page. */
export abstract class BasePage {
  constructor(readonly page: Page) {}

  get header(): Locator {
    return this.page.locator('header.page-header');
  }

  get minicartToggle(): Locator {
    return this.page.locator('.minicart-wrapper .action.showcart').first();
  }

  get searchInput(): Locator {
    return this.page.locator('#search');
  }

  get successMessage(): Locator {
    return this.page.locator('.message-success:visible').first();
  }

  get errorMessage(): Locator {
    return this.page.locator('.message-error:visible').first();
  }

  async open(path: string) {
    return open(this.page, path);
  }

  /** Luma shows the field on desktop and hides it behind a toggle on mobile, as many themes do. */
  async revealSearch(): Promise<void> {
    if (!(await this.searchInput.isVisible())) {
      await this.page.locator(env.selectors.searchToggle).first().click();
    }
    await this.searchInput.waitFor({ state: 'visible' });
  }

  async search(term: string): Promise<void> {
    await this.revealSearch();
    await this.searchInput.fill(term);
    await this.searchInput.press('Enter');
    await this.page.waitForURL(/catalogsearch\/result/);
    await waitForPageReady(this.page);
  }
}
