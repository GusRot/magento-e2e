import { Page, Locator } from '@playwright/test';
import { waitForPageReady, waitForLoader } from '../helpers/magento-waits';

/**
 * Base class for all Magento page objects.
 * Provides common header/footer locators and shared wait logic.
 */
export abstract class BasePage {
  constructor(readonly page: Page) {}

  // ── Header ──────────────────────────────────────────────────────────────────

  get header(): Locator {
    return this.page.locator('header.page-header');
  }

  get minicartToggle(): Locator {
    return this.page.locator('.minicart-wrapper .action.showcart').first();
  }

  get minicartCounter(): Locator {
    return this.page.locator('.minicart-wrapper .counter-number').first();
  }

  // Search toggle button — only needed when the theme hides #search behind a toggle.
  // Luma default: search input is always visible; this locator is unused on standard Luma.
  // Custom theme (Amasty MegaMenu): #search is hidden; the trigger must be clicked first.
  get searchTrigger(): Locator {
    return this.page.locator('.action.search.search-dropdown-trigger, .action.search').first();
  }

  // Search input field.
  // Luma default: always visible — interact with it directly.
  // Custom theme: permanently visibility:hidden; revealed only after clicking searchTrigger.
  get searchInput(): Locator {
    return this.page.locator('#search');
  }

  // ── Messages ─────────────────────────────────────────────────────────────────

  get successMessage(): Locator {
    return this.page.locator('.message-success, .messages .message-success').first();
  }

  get errorMessage(): Locator {
    return this.page.locator('.message-error, .messages .message-error').first();
  }

  // ── Navigation ───────────────────────────────────────────────────────────────

  async goto(path = '/'): Promise<void> {
    await this.page.goto(path);
    await waitForPageReady(this.page);
  }

  async waitForLoader(): Promise<void> {
    await waitForLoader(this.page);
  }

  async search(term: string): Promise<void> {
    // Luma default: #search is always visible — remove the trigger click and waitFor lines below.
    // Custom theme: #search is hidden behind a toggle; open it first.
    await this.searchTrigger.click();
    await this.searchInput.waitFor({ state: 'visible', timeout: 5_000 });
    await this.searchInput.fill(term);
    await this.searchInput.press('Enter');
    await waitForPageReady(this.page);
  }
}
