/**
 * Accessibility assessment — WCAG 2.1 AA
 *
 * 1. Automated axe-core scan of key storefront pages (critical violations flagged,
 *    everything else logged + attached to the report as a remediation backlog).
 * 2. Spot-checks for known Luma/Magento accessibility defects that axe either misses
 *    or reports too generically.
 *
 * ⚠️  THESE ARE SUGGESTIONS, NOT GATES.
 * Every check runs in "suggestion mode" by default (see helpers/a11y.ts): an unmet
 * expectation is recorded as an `a11y-suggestion` annotation and never fails the run,
 * because a stock Luma store is expected to have most of these defects. After the
 * corresponding fix is applied to the project, run with A11Y_STRICT=true so the check
 * becomes a real regression assertion:
 *
 *   npm run a11y                    # suggestion mode — reports, never fails
 *   npm run a11y:strict   # strict mode — fails on any unmet check
 *
 * Pages come from the discovered (or configured) test data plus any pages listed in A11Y_EXTRA_PAGES ("Name|/path,Other|/other-path").
 */
import AxeBuilder from '@axe-core/playwright';
import { test } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { MINICART_DISABLED, minicartEnabled, openMinicart } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { appears } from '../../helpers/magento-waits';
import { categoryPath, NO_CATEGORY, NO_SIMPLE, productPath, searchPath } from '../../helpers/navigation';
import { formatViolations, openForA11y, reportScan, scanPage, suggest } from '../../helpers/a11y';

const EXTRA_PAGES = (process.env.A11Y_EXTRA_PAGES ?? '')
  .split(',')
  .map(entry => entry.split('|').map(part => part.trim()))
  .filter(([name, path]) => name && path)
  .map(([name, path]) => ({ name, path }));

const PAGES: Array<{ name: string; path: string }> = [
  { name: 'Homepage', path: '/' },
  ...(env.categoryUrlKey ? [{ name: 'Category', path: categoryPath(env.categoryUrlKey) }] : []),
  ...(env.simpleUrlKey ? [{ name: 'Product page', path: productPath(env.simpleUrlKey) }] : []),
  { name: 'Search results', path: searchPath(env.searchTerm) },
  { name: 'Cart', path: '/checkout/cart' },
  { name: 'Contact', path: '/contact' },
  { name: 'Login', path: '/customer/account/login' },
  { name: 'Create account', path: '/customer/account/create' },
  ...EXTRA_PAGES,
];

// ── Automated axe-core scan ───────────────────────────────────────────────────

test.describe('a11y scan — WCAG 2.1 AA', () => {
  for (const { name, path } of PAGES) {
    test(`a11y: ${name} (${path})`, async ({ page }) => {
      await openForA11y(page, path);
      await reportScan(await scanPage(page), name);
    });
  }

  test('a11y: authenticated account pages', async ({ page }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    test.setTimeout(120_000);

    await login(page);

    const accountPages = [
      { name: 'Account dashboard', path: '/customer/account/' },
      { name: 'Order history', path: '/sales/order/history/' },
      { name: 'Address book', path: '/customer/address/' },
      { name: 'Account information', path: '/customer/account/edit/' },
    ];

    for (const { name, path } of accountPages) {
      await openForA11y(page, path);
      await reportScan(await scanPage(page), name);
    }
  });
});

// ── Spot-checks: known Luma defects ───────────────────────────────────────────
//
// Each test below documents one defect, the usual fix, and where it was confirmed.
// Suggestion mode applies: see the header comment of this file.

test.describe('a11y suggestions — Luma defects (enable with A11Y_STRICT=true after the fix)', () => {
  /**
   * Luma ships `<meta name="viewport" content="... maximum-scale=1.0, user-scalable=no">`
   * (Magento_Theme default_head_blocks.xml), which blocks pinch-zoom — WCAG 1.4.4.
   * Fix: override the viewport meta in the theme's default_head_blocks.xml without
   * maximum-scale / user-scalable.
   */
  test('viewport meta does not disable pinch-zoom', async ({ page }) => {
    await openForA11y(page, '/');

    const content = await page.locator('meta[name="viewport"]').first().getAttribute('content') ?? '';
    suggest(
      !/maximum-scale\s*=\s*1(\.0)?(\D|$)|user-scalable\s*=\s*(no|0)/.test(content),
      `Viewport meta disables zoom: "${content}" — drop maximum-scale=1 / user-scalable=no`,
    );
  });

  /**
   * Luma renders the "Skip to Content" link (Magento_Theme::html/skip.phtml) inside the
   * `header.panel` container. Themes that remove `header.panel` to hide the top links
   * silently remove the skip link too, while the #contentarea target survives — so a
   * `<main>`-only check never notices. Fix: move `skip_to_content` out of `header.panel`
   * before removing it.
   */
  test('skip-to-content link renders and jumps to main content', async ({ page }) => {
    await openForA11y(page, '/');

    const skipLink = page.locator('a.skip, a[href="#contentarea"]').first();
    const hasSkipLink = await skipLink.count() > 0;
    const hasTarget = await page.locator('#contentarea').count() > 0;

    suggest(hasSkipLink, 'No skip-to-content link (a.skip / a[href="#contentarea"]) rendered on the homepage');
    suggest(hasTarget, 'Skip-link target anchor (#contentarea) is missing — the skip link would have nowhere to jump');

    if (!hasSkipLink || !hasTarget) {
      return;
    }

    await skipLink.focus();
    const focusable = await skipLink.evaluate(el => el === document.activeElement);
    suggest(
      focusable,
      'Skip link is in the DOM but cannot receive focus — an ancestor (typically .panel.wrapper / header.panel) is hidden with display:none',
    );
    if (!focusable) {
      return;
    }

    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);

    // Either the browser follows the fragment, or JS moves focus into the main content directly.
    const reachedContent = page.url().includes('#contentarea') || await page.evaluate(() => {
      const target = document.getElementById('contentarea');
      const active = document.activeElement;
      if (!target || !active || active === document.body) {
        return false;
      }
      return active === target || !!(target.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    suggest(reachedContent, 'Activating the skip link neither navigated to #contentarea nor moved focus into the main content');
  });

  /**
   * Every page needs a main landmark or skip link so keyboard users can bypass the
   * header — checked on checkout, where custom one-step checkouts often drop both.
   *
   */
  test('checkout page has a skip link or main landmark', async ({ page }) => {
    await openForA11y(page, '/checkout');

    const hasSkipLink = await page.locator('a[href="#maincontent"], a[href="#contentarea"]').count() > 0;
    const hasMain = await page.locator('main, [role="main"]').count() > 0;

    suggest(hasSkipLink || hasMain, 'Checkout has neither a skip link nor a main landmark');
  });

  /**
   * Homepage CMS content often uses PageBuilder "heading" components as literal <h1>s
   * for section titles, leaving zero or several page-level <h1>s. Elements overridden
   * with aria-level="2" (e.g. Magento's related-products heading) are not counted.
   * Fix: demote section headings to <h2> and keep a single descriptive <h1>
   * (visually hidden if the design has no visible title).
   */
  test('homepage has exactly one real <h1>', async ({ page }) => {
    await openForA11y(page, '/');

    const realH1s = await page.evaluate(() =>
      Array.from(document.querySelectorAll('h1'))
        .filter(h1 => h1.getAttribute('aria-level') === null || h1.getAttribute('aria-level') === '1')
        .map(h1 => h1.textContent?.trim() ?? ''),
    );

    suggest(realH1s.length === 1, `Expected exactly one real <h1> on the homepage, found ${realH1s.length}: ${JSON.stringify(realH1s)}`);
  });

  /**
   * Core cart/noItems.phtml renders "Click <a>here</a> to continue shopping." with no
   * underline and low contrast against the surrounding text — axe link-in-text-block.
   * Fix: underline links inside `.cart-empty` (or any running text).
   */
  test('empty-cart "continue shopping" link is distinguishable from surrounding text', async ({ page }) => {
    await openForA11y(page, '/checkout/cart');
    test.skip(await page.locator('.cart-empty').count() === 0, 'Cart is not empty in this session — no empty-cart message to check');

    const results = await new AxeBuilder({ page }).include('.cart-empty').withRules(['link-in-text-block']).analyze();
    suggest(
      results.violations.length === 0,
      `Empty-cart link fails link-in-text-block:\n${formatViolations(results.violations, 'Empty cart')}`,
    );
  });

  /**
   * The icon-only "Add to Wish List" link on the PDP loses its accessible name when a
   * theme hides its text with `display: none` instead of the visually-hidden clip pattern
   * (`.lib-visually-hidden()`). Fix: use the visually-hidden mixin or add aria-label.
   *
   */
  test('PDP wishlist link has an accessible name', async ({ page }) => {
    test.skip(!env.simpleUrlKey, NO_SIMPLE);
    await openForA11y(page, productPath(env.simpleUrlKey));
    test.skip(await page.locator('a.towishlist').count() === 0, 'No a.towishlist link on this PDP (wishlist may be disabled)');

    const results = await new AxeBuilder({ page }).include('a.towishlist').withRules(['link-name']).analyze();
    suggest(
      results.violations.length === 0,
      `Wishlist link has no accessible name:\n${formatViolations(results.violations, 'PDP')}`,
    );
  });

  /**
   * Fotorama makes the main gallery stage focusable (tabindex) but gives it no role or
   * accessible name, so screen readers announce nothing when it receives focus.
   * Fix: add aria-label (e.g. "Product images") to `.fotorama__stage__shaft` via a
   * gallery mixin.
   */
  test('product gallery stage has an accessible name', async ({ page }) => {
    test.skip(!env.simpleUrlKey, NO_SIMPLE);
    await openForA11y(page, productPath(env.simpleUrlKey));

    const shaft = page.locator('.fotorama__stage__shaft').first();
    const rendered = await shaft.waitFor({ state: 'attached', timeout: 10_000 }).then(() => true, () => false);
    test.skip(!rendered, 'Fotorama gallery did not render on this PDP');

    const info = await shaft.evaluate(el => ({
      ariaLabel: el.getAttribute('aria-label'),
      ariaLabelledby: el.getAttribute('aria-labelledby'),
      tabindex: el.getAttribute('tabindex'),
    }));

    suggest(
      !!info.ariaLabel || !!info.ariaLabelledby,
      `Gallery stage (tabindex="${info.tabindex}") has no accessible name: ${JSON.stringify(info)}`,
    );
  });

  /**
   * Luma's layered navigation is initialised with mage/collapsible/accordion, which
   * stamps role="tab" on the filter titles and role="tablist" on #narrow-by-list. These
   * are independent disclosure toggles, not a tab group — screen readers announce the
   * wrong widget. Fix: a mixin that sets role="button" + aria-expanded and removes the
   * tablist role.
   */
  test('layered navigation has no invalid tab/tablist roles', async ({ page }) => {
    test.skip(!env.categoryUrlKey, NO_CATEGORY);
    await openForA11y(page, categoryPath(env.categoryUrlKey));
    test.skip(await page.locator('#layered-filter-block').count() === 0, 'No #layered-filter-block on this category');

    const roles = await page.evaluate(() => ({
      blockTitle: document.querySelector('#layered-filter-block [data-role="title"]')?.getAttribute('role') ?? null,
      narrowByList: document.getElementById('narrow-by-list')?.getAttribute('role') ?? null,
      optionTitles: Array.from(document.querySelectorAll('#narrow-by-list [data-role="title"]'))
        .map(el => el.getAttribute('role'))
        .filter(role => role === 'tab').length,
    }));

    suggest(roles.blockTitle !== 'tab', '"Shop By" toggle has role="tab" — should be role="button" with aria-expanded');
    suggest(roles.narrowByList !== 'tablist', '#narrow-by-list has role="tablist" — invalid for independent disclosure toggles');
    suggest(roles.optionTitles === 0, `${roles.optionTitles} filter title(s) have role="tab" — should be role="button"`);
  });

  /**
   * Luma's 2columns-left layout puts .sidebar-main AFTER .column.main in the DOM and
   * floats it left, so keyboard/screen-reader order (products → filters) contradicts the
   * visual order (filters → products) — WCAG 1.3.2 / 2.4.3. Fix: reorder the containers
   * in the category layout (and adjust the CSS).
   */
  test('category filter sidebar precedes the product grid in DOM order', async ({ page }) => {
    test.skip(!env.categoryUrlKey, NO_CATEGORY);
    await openForA11y(page, categoryPath(env.categoryUrlKey));

    const order = await page.evaluate(() => {
      const sidebar = document.querySelector('.columns .sidebar-main');
      const main = document.querySelector('.columns .column.main');
      if (!sidebar || !main) {
        return null;
      }
      const sidebarRect = sidebar.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      return {
        sidebarFirstInDom: !!(sidebar.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING),
        sidebarVisuallyLeft: sidebarRect.width > 0 && sidebarRect.x < mainRect.x,
      };
    });
    test.skip(order === null || !order.sidebarVisuallyLeft, 'No left sidebar next to the product grid on this layout');

    suggest(order!.sidebarFirstInDom, 'Filter sidebar is visually first but comes after the product grid in DOM/tab order');
  });

  /**
   * The minicart dropdown should stay open while a keyboard user tabs through its
   * links; some themes close it on focusout/mouseleave timers so its links can only be
   * reached by tabbing very fast.
   */
  test('minicart stays open and keeps focus while tabbing', async ({ page }) => {
    await openForA11y(page, '/');

    test.skip(!(await minicartEnabled(page)), MINICART_DISABLED);
    const opened = await openMinicart(page).then(() => true, () => false);
    test.skip(!opened, 'Minicart dropdown did not open — markup or trigger may differ');

    const panel = page.locator('.block-minicart').first();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(800);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(800);

    const stillOpen = await panel.isVisible();
    const focusInside = await page.evaluate(() => !!document.activeElement?.closest('.block-minicart'));

    suggest(
      stillOpen && focusInside,
      `Minicart closed or lost focus after two normal-paced Tab presses (open: ${stillOpen}, focus inside: ${focusInside})`,
    );
  });

  /**
   * Checkout's order summary should be a labelled region, and the "Items in Cart"
   * toggle is a single disclosure — but mage/collapsible gives it role="tab" inside a
   * role="tablist" wrapper. Fix: aria-labelledby on .opc-block-summary pointing at its
   * title, and role="button" + aria-expanded on the toggle.
   */
  test('checkout order summary is labelled and its toggle is not a tab', async ({ page, productPage }) => {
    test.skip(!env.simpleUrlKey, NO_SIMPLE);
    test.setTimeout(120_000);

    test.skip(!env.guestCheckout, 'Guest checkout is disabled on this store');

    await productPage.goto(env.simpleUrlKey);
    const added = await productPage.addToCart().then(() => true, () => false);
    test.skip(!added, 'Could not add the product to the cart');

    await openForA11y(page, '/checkout');
    const summary = page.locator('.opc-block-summary').first();
    const rendered = await summary.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
    test.skip(!rendered, '.opc-block-summary did not render — checkout may be customised');

    const info = await summary.evaluate(el => {
      const labelledBy = el.getAttribute('aria-labelledby');
      const toggle = el.querySelector('.items-in-cart [data-role="title"]');
      return {
        label: el.getAttribute('aria-label')
          ?? (labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() ?? null : null),
        toggleRole: toggle?.getAttribute('role') ?? null,
        toggleParentRole: toggle?.parentElement?.getAttribute('role') ?? null,
      };
    });

    suggest(!!info.label, '.opc-block-summary has no accessible label (aria-labelledby → "Order Summary" title)');
    suggest(info.toggleRole !== 'tab', '"Items in Cart" toggle has role="tab" — should be role="button" with aria-expanded');
    suggest(info.toggleParentRole !== 'tablist', '.items-in-cart wrapper has role="tablist" — invalid for a single disclosure toggle');
  });

  /** Filter groups are disclosures: Enter must toggle them and aria-expanded must follow. */
  test('filter groups toggle with Enter and report aria-expanded', async ({ page, categoryPage }) => {
    test.skip(!env.categoryUrlKey, NO_CATEGORY);
    await openForA11y(page, categoryPath(env.categoryUrlKey));
    const title = categoryPage.filterTitles.last();
    test.skip(!(await appears(title)), 'This category has no filters');

    const before = await title.getAttribute('aria-expanded');
    await title.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const after = await title.getAttribute('aria-expanded');
    suggest(after !== null && after !== (before ?? 'false'), `Enter did not toggle the filter group (aria-expanded: ${before} → ${after})`);
  });

  /** The sorter and "Show N per page" selects need a label. */
  test('toolbar selects have accessible names', async ({ page }) => {
    test.skip(!env.categoryUrlKey, NO_CATEGORY);
    await openForA11y(page, categoryPath(env.categoryUrlKey));
    test.skip(await page.locator('.toolbar-products select').count() === 0, 'No toolbar selects on this category');

    const results = await new AxeBuilder({ page }).include('.toolbar-products').withRules(['select-name']).analyze();
    suggest(results.violations.length === 0, `Unnamed toolbar selects:\n${formatViolations(results.violations, 'Category')}`);
  });

  /** Icon-only links must expose a name. */
  test('category page has no links without an accessible name', async ({ page }) => {
    test.skip(!env.categoryUrlKey, NO_CATEGORY);
    await openForA11y(page, categoryPath(env.categoryUrlKey));

    const results = await new AxeBuilder({ page }).include('.columns').withRules(['link-name']).analyze();
    suggest(results.violations.length === 0, `Links without a name:\n${formatViolations(results.violations, 'Category')}`);
  });

  /** Keyboard users must see where they are — WCAG 2.4.7. */
  test('keyboard focus is visible on the first header stops', async ({ page }) => {
    await openForA11y(page, '/');
    const invisible: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const problem = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const look = () => {
          const s = getComputedStyle(el);
          return [s.outlineStyle === 'none' ? 0 : s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine, s.color].join();
        };
        const focused = look();
        el.blur();
        const blurred = look();
        el.focus();
        return focused === blurred ? el.outerHTML.slice(0, 120) : null;
      });
      if (problem) invisible.push(problem);
    }
    suggest(invisible.length === 0, `No visible focus style on:\n${invisible.join('\n')}`);
  });
});
