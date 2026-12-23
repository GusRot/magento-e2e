import { test, expect } from '../../fixtures';
import { getMinicartCount, MINICART_DISABLED, minicartEnabled, openMinicart } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';
import { appears, clickAndConfirm, waitForPageReady } from '../../helpers/magento-waits';

test('empty cart shows its message', async ({ cartPage }) => {
  await cartPage.goto();
  await expect(cartPage.emptyCartMessage).toBeVisible();
  await expect(cartPage.cartItems).toHaveCount(0);
});

test.describe('Cart with one product', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);

  test.beforeEach(async ({ productPage, page }) => {
    await productPage.goto(env.simpleUrlKey);
    await productPage.addToCart();
    await expect.poll(() => getMinicartCount(page)).toBeGreaterThan(0);
  });

  test('minicart leads to the cart page', async ({ page, cartPage }) => {
    if (await minicartEnabled(page)) {
      await openMinicart(page);
      await page.locator('.block-minicart .action.viewcart').click();
    } else {
      await cartPage.minicartToggle.click();
    }
    await page.waitForURL(/checkout\/cart/);
    await expect(cartPage.cartItems).toHaveCount(1);
  });

  test('minicart quantity can be changed', async ({ page }) => {
    test.skip(!(await minicartEnabled(page)), MINICART_DISABLED);
    await openMinicart(page);
    const qty = page.locator('.block-minicart input.cart-item-qty').first();
    test.skip(!(await appears(qty, 5_000)) || !(await qty.isEditable()), 'The minicart quantity is not editable in this theme');

    const target = await getMinicartCount(page) + 1;
    await qty.fill(String(target));
    await qty.press('Tab');
    const update = page.locator('.block-minicart .update-cart-item').first();
    if (await appears(update)) {
      await update.click();
    }
    await expect.poll(() => getMinicartCount(page), { timeout: 20_000 }).toBe(target);
  });

  test('minicart item can be removed', async ({ page }) => {
    test.skip(!(await minicartEnabled(page)), MINICART_DISABLED);
    await openMinicart(page);
    await clickAndConfirm(page, page.locator('.block-minicart .action.delete').first());
    await expect.poll(() => getMinicartCount(page), { timeout: 20_000 }).toBe(0);
  });

  test('cart page shows the item, the summary and an enabled checkout button', async ({ cartPage }) => {
    await cartPage.goto();
    await expect(cartPage.cartItems).toHaveCount(1);
    await expect(cartPage.orderSummary).toBeVisible();
    await expect(cartPage.subtotal).toContainText(/\d/, { timeout: 20_000 });
    await expect(cartPage.proceedToCheckoutButton).toBeEnabled();
  });

  test('cart page quantity can be updated', async ({ cartPage, page }) => {
    await cartPage.goto();
    test.skip(!(await cartPage.updateButton.isVisible()), 'This theme has no Update Cart button');
    const target = String(Number(await cartPage.qtyInput.inputValue()) + 1);
    await cartPage.qtyInput.fill(target);
    await Promise.all([page.waitForEvent('load'), cartPage.updateButton.click()]);
    await waitForPageReady(page);
    await expect(cartPage.qtyInput).toHaveValue(target);
  });
});
