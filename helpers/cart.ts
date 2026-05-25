/**
 * Cart and minicart interaction helpers for Magento 2.
 *
 * Magento's minicart is a Knockout.js component that loads asynchronously.
 * The cart counter and sidebar update after an XHR roundtrip, not immediately
 * after the "Add to Cart" button click. These helpers account for that delay.
 */
import { Page, expect } from '@playwright/test';
import { waitForLoader, waitForMessage, waitForCustomerData, waitForKoScope, waitForPageReady } from './magento-waits';

/**
 * Add the currently viewed product to the cart by clicking the primary CTA.
 * Waits for the success message and minicart counter update.
 *
 * Call this from a PDP (Product Detail Page) after any required selections
 * (size, color, etc.) have already been made.
 */
export async function addToCart(page: Page): Promise<void> {
  const addBtn = page.locator('#product-addtocart-button');
  await expect(addBtn).toBeEnabled({ timeout: 10_000 });
  await addBtn.click();

  // Magento disables the button and shows a loader during the request
  await waitForLoader(page);

  // Wait for the success message confirming the item was added
  await waitForMessage(page, 'success', 10_000);
}

/**
 * Open the minicart sidebar by clicking the cart icon in the header.
 * Waits for the KO-rendered content to appear before returning.
 */
export async function openMinicart(page: Page): Promise<void> {
  // The minicart toggle button in Magento Luma/Blank themes
  const toggle = page.locator('[data-block="minicart"] .action.showcart, .minicart-wrapper .action.showcart').first();
  await expect(toggle).toBeVisible({ timeout: 10_000 });
  await toggle.click();

  // Wait for the minicart content area to become visible
  const content = page.locator('#minicart-content-wrapper, [data-role="dropdownDialog"] .minicart-items');
  await expect(content.first()).toBeVisible({ timeout: 10_000 });

  // Allow KO to finish rendering the item list
  await waitForKoScope(page, 'minicart_content');
  await waitForCustomerData(page);
}

/**
 * Returns the number shown on the minicart counter badge.
 * Returns 0 when the counter is empty or hidden.
 */
export async function getMinicartCount(page: Page): Promise<number> {
  const counter = page.locator('.minicart-wrapper .counter-number, .minicart-wrapper .counter.qty .counter-number').first();
  const visible = await counter.isVisible({ timeout: 5_000 }).catch(() => false);
  if (!visible) return 0;

  const text = await counter.innerText();
  return parseInt(text.trim(), 10) || 0;
}

/**
 * Click "View and Edit Cart" inside the open minicart to navigate to the full cart page.
 */
export async function goToCartFromMinicart(page: Page): Promise<void> {
  await page.getByRole('link', { name: /view and edit cart/i }).click();
  await page.waitForURL(/checkout\/cart/, { timeout: 15_000 });
}

/**
 * Click "Proceed to Checkout" inside the open minicart.
 */
export async function proceedToCheckoutFromMinicart(page: Page): Promise<void> {
  await page.getByRole('button', { name: /proceed to checkout/i }).click();
  await page.waitForURL(/checkout/, { timeout: 20_000 });
}

/**
 * Apply a coupon code in the cart page discount section.
 * Expands the coupon section if it is collapsed, fills the code, and clicks Apply.
 * Call this after navigating to /checkout/cart.
 */
export async function applyCoupon(page: Page, code: string): Promise<void> {
  // Expand the discount section if it is collapsible and currently closed
  const discountTitle = page.locator('#block-discount-heading, .discount .title, [data-toggle="collapse"][href*="discount"]').first();
  const titleVisible = await discountTitle.isVisible({ timeout: 2_000 }).catch(() => false);
  if (titleVisible) {
    const expanded = await discountTitle.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await discountTitle.click();
      await page.waitForSelector('#coupon_code', { state: 'visible', timeout: 5_000 });
    }
  }

  await page.locator('#coupon_code').fill(code);
  const applyBtn = page.locator('.discount button.action.apply, #discount-form button[type="submit"]').first();
  await applyBtn.click();
  await waitForLoader(page);
}

/**
 * Empty the cart for the currently logged-in customer.
 *
 * Magento stores the cart server-side per customer account — clearing browser
 * cookies does not reset it. Call this in beforeEach for tests that need a
 * predictable single-item cart.
 *
 * Strategy: collect all delete URLs at once (each includes a valid form_key),
 * then navigate to them sequentially. This is more reliable than clicking
 * delete buttons one at a time and waiting for re-renders.
 */
export async function clearCart(page: Page): Promise<void> {
  await page.goto('/checkout/cart');
  await page.waitForLoadState('networkidle');

  const deleteUrls = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>('a.action.delete'))
      .map(el => el.href),
  );

  for (const url of deleteUrls) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
  }
}
