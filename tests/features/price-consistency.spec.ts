import { test, expect } from '../../fixtures';
import { minicartEnabled, openMinicart } from '../../helpers/cart';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';

/** Digits only, so "$1,234.00", "1.234,00 €" and "R$ 1.234,00" all compare the same way. */
const digits = (text: string) => text.replace(/\D/g, '');

test('price is the same on the product page, minicart and cart', async ({ productPage, cartPage, page }) => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);
  await productPage.goto(env.simpleUrlKey);
  const price = digits(await productPage.price.innerText());
  expect(price).not.toBe('');

  await productPage.addToCart();
  if (await minicartEnabled(page)) {
    await openMinicart(page);
    await expect.poll(async () => digits(await page.locator('.block-minicart .minicart-items .price').first().innerText()))
      .toBe(price);
  }

  await cartPage.goto();
  const qty = await cartPage.qtyInput.inputValue();
  test.skip(qty !== '1', 'This product has a minimum quantity, so the subtotal is not its unit price');
  await expect(cartPage.subtotal).toBeVisible({ timeout: 20_000 });
  expect(digits(await cartPage.subtotal.innerText())).toBe(price);
});
