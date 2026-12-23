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

  /**
   * Links from a card to its product, whatever the card looks like: name, photo, button or an
   * overlay. Only anchors that do something else (compare, wish list, cart, reviews) are left out.
   */
  productLinks(card: Locator): Locator {
    const other = ['[href^="#"]', '[href^="javascript"]', '[href*="#"]', '[data-post]', '[href*="/wishlist/"]', '[href*="/product_compare/"]', '[href*="/checkout/"]'];
    return card.locator(`a[href]${other.map(selector => `:not(${selector})`).join('')}`);
  }

  /**
   * Click a card like a shopper: on the spot where its link is, even when the theme lays another
   * link over it. Fails when something outside the card, such as a cookie banner, is in the way.
   */
  async clickCard(card: Locator): Promise<string> {
    const link = this.productLinks(card).locator('visible=true').first();
    const { href, blocker } = await link.evaluate((a: HTMLAnchorElement) => {
      a.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = a.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const inside = !!top && !!a.closest('.product-item')?.contains(top);
      return { href: a.href, blocker: inside ? null : (top?.outerHTML.slice(0, 150) ?? 'nothing clickable') };
    });
    if (blocker) {
      throw new Error(`The product card is covered by ${blocker}\nIf it is a popup, add its close button to OVERLAY_DISMISS_SELECTORS`);
    }
    await link.click({ force: true });
    return href;
  }

  /** Product URLs of the first `count` cards. */
  async productUrls(count: number): Promise<string[]> {
    const urls: string[] = [];
    for (const card of (await this.productItems.all()).slice(0, count)) {
      const link = this.productLinks(card).first();
      if (await link.count()) {
        urls.push(await link.evaluate((a: HTMLAnchorElement) => a.href));
      }
    }
    return urls;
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
