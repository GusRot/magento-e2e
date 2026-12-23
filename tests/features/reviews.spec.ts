import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { NO_SIMPLE } from '../../helpers/navigation';
import { waitForMessage } from '../../helpers/magento-waits';

test.describe('Product reviews', () => {
  test.skip(!env.simpleUrlKey, NO_SIMPLE);
  test.skip(!env.reviewsEnabled, 'Product reviews are disabled on this store');

  test.beforeEach(async ({ productPage, page }) => {
    await productPage.goto(env.simpleUrlKey);
    test.skip(await page.locator('#review-form').count() === 0, 'No review form for guests on this store');
    const opener = page.locator('#tab-label-reviews-title, .reviews-actions .action.add').locator('visible=true').first();
    test.skip(await opener.count() === 0, 'This theme has no standard link to the review form');
    await opener.click();
  });

  test('review form is reachable', async ({ page }) => {
    for (const name of ['nickname', 'title', 'detail']) {
      await expect(page.locator(`#review-form [name="${name}"]`)).toBeVisible();
    }
  });

  test('a review can be submitted', { tag: '@writes' }, async ({ page }) => {
    const form = page.locator('#review-form');
    for (const rating of await form.locator('.review-control-vote').all()) {
      // Stars are stacked labels over hidden radios, so a mouse click may hit another star
      await rating.locator('input[type="radio"]').last().evaluate((radio: HTMLInputElement) => radio.click());
    }
    await form.locator('[name="nickname"]').fill('E2EReviewer');
    await form.locator('[name="title"]').fill('Automated test review');
    await form.locator('[name="detail"]').fill('Submitted by an automated test. Please disregard.');
    await form.locator('button.submit').click();
    await waitForMessage(page, 'success', 30_000);
  });
});
