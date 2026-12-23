import { Page, expect } from '@playwright/test';
import { appears, clickAndConfirm, open, waitForLoader, waitForPageReady } from './magento-waits';

export const minicartPanel = (page: Page) => page.locator('.minicart-wrapper .block-minicart').first();

export const MINICART_DISABLED = 'Display Mini Cart is off (Stores > Configuration > Sales > Checkout > Mini Cart)';

/** With "Display Mini Cart" off, Magento does not render the panel and the icon links to the cart. */
export async function minicartEnabled(page: Page): Promise<boolean> {
  await expect(page.locator('.minicart-wrapper').first()).toBeAttached();
  return await minicartPanel(page).count() > 0;
}

/** Open the minicart. Some themes open it by themselves after add to cart. */
export async function openMinicart(page: Page): Promise<void> {
  const panel = minicartPanel(page);
  await expect(async () => {
    if (!(await panel.isVisible())) {
      await page.locator('.minicart-wrapper .action.showcart').first().click({ timeout: 5_000 });
    }
    await expect(panel).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await waitForLoader(page);
}

/** Quantity on the minicart badge; 0 when it is empty or hidden. */
export async function getMinicartCount(page: Page): Promise<number> {
  const counter = page.locator('.minicart-wrapper .counter-number').first();
  return parseInt(await counter.innerText({ timeout: 5_000 }).catch(() => '0'), 10) || 0;
}

/** Fill the coupon field on the cart page, expanding the discount block when collapsed. */
export async function applyCoupon(page: Page, code: string): Promise<void> {
  const field = page.locator('#coupon_code');
  if (!(await field.isVisible())) {
    await page.locator('#block-discount .title').click();
  }
  await field.fill(code);
  await page.locator('#block-discount button.action.apply').click();
  await waitForPageReady(page);
}

/** Empty the cart. Customer carts are stored server-side, so a new browser session is not enough. */
export async function clearCart(page: Page): Promise<void> {
  await open(page, '/checkout/cart');
  const remove = page.locator('#shopping-cart-table .action-delete');
  for (let left = await remove.count(); left > 0; left--) {
    await clickAndConfirm(page, remove.first());
    await expect(remove).toHaveCount(left - 1, { timeout: 20_000 });
    await waitForPageReady(page);
  }
  await appears(page.locator('.cart-empty'), 5_000);
}
