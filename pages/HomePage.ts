import { Locator } from '@playwright/test';
import { env } from '../helpers/env';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  get logo(): Locator {
    return this.page.locator(env.selectors.logo).first();
  }

  get mainNav(): Locator {
    return this.page.locator(env.selectors.mainNav).first();
  }

  get footer(): Locator {
    return this.page.locator('footer.page-footer');
  }

  async goto() {
    return this.open('/');
  }
}
