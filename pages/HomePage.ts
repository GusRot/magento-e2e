import { Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  // CMS hero/banner — common in Magento home pages built with PageBuilder
  get heroBanner(): Locator {
    return this.page.locator(
      '.pagebuilder-banner-wrapper, [data-content-type="banner"], .banner-container',
    ).first();
  }

  // Logo
  // Luma default: return this.page.locator('.logo');
  // Custom theme (Amasty MegaMenu): logo is rendered as .ammenu-logo
  get logo(): Locator {
    return this.page.locator('.ammenu-logo, .page-header img').first();
  }

  // Main navigation menu
  // Luma default: return this.page.locator('nav.navigation, .navigation');
  // Custom theme (Amasty MegaMenu): nav is rendered as .ammenu-menu-main
  get mainNav(): Locator {
    return this.page.locator('nav.navigation, .navigation, .ammenu-menu-main');
  }

  // Footer
  get footer(): Locator {
    return this.page.locator('footer.page-footer');
  }

  async goto(): Promise<void> {
    await super.goto('/');
  }
}
