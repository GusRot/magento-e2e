import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';

test.describe('Product detail tabs', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);

  test('switch by click and by arrow keys', async ({ productPage, page }) => {
    await productPage.goto(env.simpleUrlKey);
    const titles = page.locator('.product.data.items > .data.item.title');
    test.skip(await titles.count() < 2, 'The product has fewer than two tabs');
    await expect(titles.first()).toHaveAttribute('role', 'tab');

    const panel = async (index: number) => page.locator(`[id="${await titles.nth(index).getAttribute('aria-controls')}"]`);
    const [first, second] = [await panel(0), await panel(1)];
    await expect(first).toBeVisible();
    await titles.nth(1).locator('a').click();
    await expect(second).toBeVisible();
    await expect(first).toBeHidden();

    await titles.nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(titles.nth(1)).toBeFocused();
  });
});
