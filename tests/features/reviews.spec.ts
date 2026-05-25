/**
 * Product reviews — verify the review form is accessible and can be submitted.
 *
 * Note: Magento holds reviews for admin approval before publishing.
 * These tests verify the submission flow only, not the published review display.
 */
import { test, expect } from '../../fixtures';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

const SIMPLE_URL_KEY = process.env.PRODUCT_SIMPLE_URL_KEY;

test.describe('Product reviews', () => {
  test.skip(!SIMPLE_URL_KEY, 'Set PRODUCT_SIMPLE_URL_KEY in .env');

  test.beforeEach(async ({ productPage }) => {
    await productPage.goto(SIMPLE_URL_KEY!);
  });

  test('reviews section is visible on the PDP', async ({ page }) => {
    // Luma renders a review summary near the product title with a count/link
    const reviewsSection = page.locator(
      '.product-reviews-summary, #reviews, .reviews-actions',
    ).first();
    await expect(reviewsSection).toBeVisible({ timeout: 10_000 });
  });

  test('review form is accessible on the PDP', async ({ page }) => {
    // "Add Your Review" link scrolls to / reveals the form
    const reviewLink = page.locator('a[href="#reviews"], .action.add, a:has-text("Add Your Review")').first();
    const linkVisible = await reviewLink.isVisible({ timeout: 5_000 }).catch(() => false);
    if (linkVisible) {
      await reviewLink.click();
      await page.waitForTimeout(500); // allow scroll/tab animation
    }

    // The review form should now be visible
    const reviewForm = page.locator('#review-form');
    await expect(reviewForm).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('input[name="nickname"], #nickname_field')).toBeVisible();
    await expect(page.locator('input[name="title"], #summary_field')).toBeVisible();
    await expect(page.locator('textarea[name="detail"], #review_field')).toBeVisible();
  });

  test('submitting a review shows a pending-approval message', async ({ page }) => {
    // Scroll to / open the review form
    const reviewLink = page.locator('a[href="#reviews"], .action.add, a:has-text("Add Your Review")').first();
    if (await reviewLink.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await reviewLink.click();
      await page.waitForTimeout(500);
    }

    const reviewForm = page.locator('#review-form');
    await expect(reviewForm).toBeVisible({ timeout: 10_000 });

    // Select 5-star rating — Magento renders labelled radio buttons per rating attribute
    // Luma default: label.rating-5 for 5 stars; falls back to clicking the highest-value radio
    // Magento star rating labels are CSS-stacked; force:true bypasses the overlapping label.
    const fiveStarLabel = page.locator('label.rating-5, label[for*="_5"]').first();
    if (await fiveStarLabel.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await fiveStarLabel.click({ force: true });
    } else {
      // Fallback: dispatch click directly on the radio input
      const fiveStarRadio = page.locator('input[name*="vote_value"][value="5"]').first();
      await fiveStarRadio.dispatchEvent('click');
    }

    await page.locator('input[name="nickname"], #nickname_field').fill('E2EReviewer');
    await page.locator('input[name="title"], #summary_field').fill('Automated test review');
    await page.locator('textarea[name="detail"], #review_field').fill(
      'This review was submitted by an automated E2E test. Please disregard.',
    );

    await reviewForm.locator('button[type="submit"]').click();
    await waitForLoader(page);
    await waitForPageReady(page);

    // Magento redirects back to PDP and shows a flash message at the top of the page.
    // Scroll to top so the message is in the viewport for the assertion.
    await page.evaluate(() => window.scrollTo(0, 0));

    const successMsg = page.locator(
      '.message-success, .message-notice, .messages .message, .page.messages .message',
    ).first();
    await expect(successMsg).toBeVisible({ timeout: 20_000 });
  });
});
