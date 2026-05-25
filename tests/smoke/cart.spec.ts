import { test, expect } from '../../fixtures';
import { openMinicart, getMinicartCount, goToCartFromMinicart } from '../../helpers/cart';
import { waitForPageReady } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;

test.describe('Minicart', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env to enable cart tests');

  test.beforeEach(async ({ productPage }) => {
    // Seed the cart with one item before each test in this suite
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('minicart toggle opens the sidebar', async ({ page }) => {
    await openMinicart(page);

    // The minicart sidebar / dropdown should be visible
    const sidebar = page.locator(
      '#minicart-content-wrapper, [data-role="dropdownDialog"], .minicart-items',
    ).first();
    await expect(sidebar).toBeVisible();
  });

  test('minicart counter reflects added item', async ({ page }) => {
    const count = await getMinicartCount(page);
    expect(count).toBeGreaterThan(0);
  });

  test('"View and Edit Cart" link navigates to cart page', async ({ page }) => {
    await openMinicart(page);
    await goToCartFromMinicart(page);

    await expect(page).toHaveURL(/checkout\/cart/);
  });
});

test.describe('Cart page', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env to enable cart tests');

  test.beforeEach(async ({ productPage }) => {
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('cart page loads and shows cart table', async ({ cartPage }) => {
    await cartPage.goto();

    await expect(cartPage.cartTable).toBeVisible();
    await expect(cartPage.cartItems.first()).toBeVisible();
  });

  test('cart page shows order summary with subtotal', async ({ cartPage }) => {
    await cartPage.goto();

    await expect(cartPage.orderSummary).toBeVisible();
    await expect(cartPage.subtotal).toBeVisible();

    const subtotalText = await cartPage.subtotal.innerText();
    expect(subtotalText).toMatch(/\$[\d,.]+/);
  });

  test('"Proceed to Checkout" button is visible and enabled', async ({ cartPage }) => {
    await cartPage.goto();
    await expect(cartPage.proceedToCheckoutButton).toBeEnabled();
  });
});

test.describe('Minicart extended', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env to enable cart tests');

  test.beforeEach(async ({ productPage }) => {
    await productPage.goto(SIMPLE_URL_KEY!);
    await productPage.addToCart();
  });

  test('update quantity in minicart reflects new count', async ({ page }) => {
    await openMinicart(page);

    const qtyInput = page.locator('input.item-qty, .minicart-items input[data-cart-item-id]').first();
    await qtyInput.fill('2');

    // Luma shows an update button per line item when qty changes
    const updateBtn = page.locator('.update-cart-item').first();
    const updateVisible = await updateBtn.isVisible({ timeout: 2_000 }).catch(() => false);
    if (updateVisible) {
      await updateBtn.click();
    } else {
      await qtyInput.press('Enter');
    }

    await waitForPageReady(page);
    const count = await getMinicartCount(page);
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('remove item from minicart empties the cart', async ({ page }) => {
    await openMinicart(page);

    const deleteBtn = page.locator('.minicart-items .action.delete').first();
    await expect(deleteBtn).toBeVisible({ timeout: 10_000 });

    // Magento may show a JS confirm dialog on delete — accept it automatically
    page.once('dialog', (dialog) => dialog.accept());
    await deleteBtn.click();

    await waitForPageReady(page);
    const count = await getMinicartCount(page);
    expect(count).toBe(0);
  });
});

test.describe('Empty cart', () => {
  test('shows empty cart message when no items are present', async ({ cartPage, page }) => {
    // Clear cart by navigating to the empty cart endpoint
    await page.context().clearCookies();
    await cartPage.goto();
    await waitForPageReady(page);

    // Either the empty message is shown, or there are no item rows
    const isEmpty = await cartPage.emptyCartMessage.isVisible({ timeout: 5_000 }).catch(() => false);
    const itemCount = await cartPage.cartItems.count();

    expect(isEmpty || itemCount === 0).toBe(true);
  });
});
