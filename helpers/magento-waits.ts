/**
 * Magento-specific wait utilities.
 *
 * Magento 2 uses Knockout.js for client-side rendering and loads customer/cart
 * data asynchronously via customer-data.js. These helpers guard against the most
 * common sources of test flakiness in Magento storefronts.
 */
import { Page } from '@playwright/test';

/**
 * Wait for the Magento loading overlay (.loading-mask) to appear and then clear.
 * If no overlay appears within the probe window we assume the action was instant.
 */
export async function waitForLoader(page: Page, timeout = 15_000): Promise<void> {
  try {
    // Give the mask up to 2 s to appear; then wait for it to disappear.
    await page.waitForSelector('.loading-mask', { state: 'visible', timeout: 2_000 });
    await page.waitForSelector('.loading-mask', { state: 'hidden', timeout });
  } catch {
    // Mask never appeared — operation was instant. That's fine.
  }
}

/**
 * Wait for the Magento AJAX spinner that appears on buttons (e.g. "Add to Cart").
 * Magento adds `.disabled` + a spinner SVG to the button while the request is in flight.
 */
export async function waitForButtonSpinner(page: Page, buttonLocator: string, timeout = 10_000): Promise<void> {
  try {
    await page.waitForSelector(`${buttonLocator}.disabled`, { state: 'visible', timeout: 2_000 });
    await page.waitForSelector(`${buttonLocator}.disabled`, { state: 'hidden', timeout });
  } catch {
    // Spinner never appeared — response was instant.
  }
}

/**
 * Wait for the Magento customer-data sections (minicart, customer, cart) to finish
 * their initial async fetch. Reliable for pages that show customer-specific content.
 *
 * Magento loads customer data via XHR after the initial page render; this waits
 * for networkidle as the most reliable cross-browser signal.
 */
export async function waitForCustomerData(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {
    // networkidle can time-out on pages with long-polling; treat it as non-fatal.
  });
}

/**
 * Dismiss the age-verification gate used on this storefront.
 * The popup blocks interaction with any form inputs beneath it.
 * Clicking "Enter" sets the age-verified cookie and removes the overlay.
 *
 * Note: this is extension-specific (age-gate popup).
 * On a standard Luma store with no age gate this function is a safe no-op.
 */
export async function dismissAgeGate(page: Page): Promise<void> {
  const enterBtn = page.locator('button.check_dob, button.wk_button:has-text("Enter")').first();
  const visible = await enterBtn.isVisible({ timeout: 2_000 }).catch(() => false);
  if (visible) {
    await enterBtn.click();
    // Wait for the overlay to clear before continuing
    await enterBtn.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

/**
 * Composite "page is ready" guard: DOM loaded → loading masks cleared → network idle
 * → age gate dismissed.
 * Use this after navigating to a new page.
 */
export async function waitForPageReady(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded');
  await waitForLoader(page);
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
  await dismissAgeGate(page);
}

/**
 * Wait for a Magento flash message of a given type to become visible.
 * Magento renders these under `.messages` with classes like `.message-success`.
 */
export async function waitForMessage(
  page: Page,
  type: 'success' | 'error' | 'notice' | 'warning' = 'success',
  timeout = 10_000,
): Promise<void> {
  // Magento uses both `.message-success` and `.message.message-success` depending on context
  await page.waitForSelector(
    `.message-${type}, .messages .message.message-${type}`,
    { state: 'visible', timeout },
  );
}

/**
 * Dismiss a cookie-consent banner if one is present.
 * Safe to call on every page load; silently no-ops when no banner is found.
 */
export async function dismissCookieConsent(page: Page): Promise<void> {
  const selectors = [
    '[data-role="cookie-consent-accept"]',
    '.action.allow',
    '#btn-cookie-allow',
    'button:has-text("Accept")',
    'button:has-text("Allow")',
  ].join(', ');

  const btn = page.locator(selectors).first();
  const visible = await btn.isVisible({ timeout: 2_000 }).catch(() => false);
  if (visible) {
    await btn.click();
  }
}

/**
 * Wait for Knockout.js-rendered content inside a data-bind scope to be populated.
 * Pass the scope name (e.g. 'minicart_content') to target a specific KO component.
 */
export async function waitForKoScope(page: Page, scopeName: string, timeout = 10_000): Promise<void> {
  await page.waitForFunction(
    (scope) => {
      const el = document.querySelector(`[data-bind*="scope: '${scope}'"]`);
      if (!el) return true; // Scope not on this page — nothing to wait for.
      // The element should have rendered children beyond the loading spinner.
      return (el.children.length > 0);
    },
    scopeName,
    { timeout },
  ).catch(() => {
    // KO scope not found or timed out — non-fatal, continue test.
  });
}
