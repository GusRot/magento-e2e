/**
 * Magento-specific waits.
 *
 * `networkidle` is avoided on purpose: analytics and chat widgets keep real stores busy
 * forever. Magento's own signals (RequireJS, data-mage-init, jQuery.active) are used instead.
 */
import { Locator, Page, expect } from '@playwright/test';
import { env } from './env';

/**
 * True once `locator` becomes visible within `timeout`, false otherwise.
 * Use instead of `isVisible({ timeout })`: Playwright ignores that timeout.
 */
export async function appears(locator: Locator, timeout = 3_000): Promise<boolean> {
  return locator.first().waitFor({ state: 'visible', timeout }).then(() => true, () => false);
}

/** Wait for Magento's loading overlay to clear, allowing a moment for it to show up first. */
export async function waitForLoader(page: Page, timeout = 30_000): Promise<void> {
  const mask = page.locator('.loading-mask:visible');
  await appears(mask, 300);
  await expect(mask).toHaveCount(0, { timeout });
}

/** Wait until RequireJS, data-mage-init widgets and jQuery requests have settled. Never fails. */
export async function waitForMagentoJs(page: Page, timeout = 10_000): Promise<void> {
  await page.waitForFunction(() => {
    const w = window as any;
    if (document.readyState !== 'complete' || !w.jQuery || w.jQuery.active > 0) {
      return false;
    }
    const registry = w.require?.s?.contexts?._?.registry ?? {};
    const loading = Object.values<any>(registry).some(module => module.enabled && !module.error);
    // Hidden widgets, such as the login popup's e-mail field, may never be initialised
    const pending = Array.from(document.querySelectorAll<HTMLElement>('[data-mage-init]')).some(el => el.offsetParent);
    return !loading && !pending;
  }, undefined, { timeout }).catch(() => {});
}

/** Use after every navigation. */
export async function waitForPageReady(page: Page): Promise<void> {
  await page.waitForLoadState('load');
  await waitForMagentoJs(page);
  await waitForLoader(page);
  await dismissOverlays(page);
}

/** Navigate and wait until the page can be interacted with. */
export async function open(page: Page, path: string) {
  const response = await page.goto(path);
  await waitForPageReady(page);
  return response;
}

/** Wait for a flash message. */
export async function waitForMessage(
  page: Page,
  type: 'success' | 'error' | 'notice' = 'success',
  timeout = 20_000,
): Promise<void> {
  const expected = page.locator(`.message-${type}:visible`).first();
  const error = page.locator('.message-error:visible').first();
  await expect(expected.or(error).first(), `The store showed no ${type} message`).toBeVisible({ timeout });
  if (type !== 'error' && await error.isVisible()) {
    throw new Error(`The store answered with an error: "${(await error.innerText()).trim()}"`);
  }
}

/** Click the popups listed in OVERLAY_DISMISS_SELECTORS, when visible. */
export async function dismissOverlays(page: Page): Promise<void> {
  for (const selector of env.overlaySelectors) {
    const button = page.locator(selector).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click({ timeout: 2_000 }).catch(() => {});
      await button.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
    }
  }
}

/** Accept a native confirm() or Magento's modal, whichever the clicked element opens. */
export async function clickAndConfirm(page: Page, target: Locator): Promise<void> {
  page.once('dialog', dialog => dialog.accept());
  await target.click();
  const accept = page.locator('.modal-popup._show .action-accept, .modal-popup._show .action-primary');
  if (await appears(accept, 2_000)) {
    await accept.first().click();
  }
}
