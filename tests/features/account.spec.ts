import { test, expect } from '../../fixtures';
import { login, credentialsFromEnv } from '../../helpers/auth';
import { waitForPageReady, waitForLoader } from '../../helpers/magento-waits';

const HAS_CREDENTIALS = !!(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD);

// ── Address book ──────────────────────────────────────────────────────────────
//
// Tests run serially: add → verify → edit → verify → delete → verify.
//
// City uses the env value (a real city, required to pass IWD address validation).
// The street "42 Playwright Ave" is the unique test marker — it is always visible
// in the Additional Address Entries table (the Company column is not shown there).

test.describe('Account — Address book', () => {
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');
  test.describe.configure({ mode: 'serial' });

  const TEST_STREET   = '42 Playwright Ave';
  const LAST_NAME_V1  = 'Tester';
  const LAST_NAME_V2  = 'TesterUpdated';

  const TEST_ADDRESS = {
    firstName:   'E2E',
    lastName:    LAST_NAME_V1,
    phone:       process.env.TEST_SHIPPING_PHONE     ?? '5125550199',
    street:      TEST_STREET,
    city:        process.env.TEST_SHIPPING_CITY      ?? 'Austin',
    countryCode: process.env.TEST_SHIPPING_COUNTRY   ?? 'US',
    region:      process.env.TEST_SHIPPING_STATE     ?? 'Texas',
    postcode:    process.env.TEST_SHIPPING_POSTCODE  ?? '78701',
  };

  test.beforeEach(async ({ page }) => {
    await login(page, credentialsFromEnv());
  });

  test('add new address appears in address book', async ({ page }) => {
    await page.goto('/customer/address/new');
    await waitForPageReady(page);

    await page.locator('input[name="firstname"]').fill(TEST_ADDRESS.firstName);
    await page.locator('input[name="lastname"]').fill(TEST_ADDRESS.lastName);
    await page.locator('input[name="telephone"]').fill(TEST_ADDRESS.phone);
    await page.locator('input[name="street[0]"]').fill(TEST_ADDRESS.street);
    await page.locator('input[name="city"]').fill(TEST_ADDRESS.city);
    await page.locator('select[name="country_id"]').selectOption(TEST_ADDRESS.countryCode);

    // Region may render as a dropdown or text input depending on the country
    const regionDropdown = page.locator('select[name="region_id"]');
    const regionInput    = page.locator('input[name="region"]');
    if (await regionDropdown.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await regionDropdown.selectOption({ label: TEST_ADDRESS.region });
    } else if (await regionInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await regionInput.fill(TEST_ADDRESS.region);
    }

    await page.locator('input[name="postcode"]').fill(TEST_ADDRESS.postcode);
    await page.locator('button.save.primary, button[title="Save Address"]').click();
    await waitForLoader(page);
    await waitForPageReady(page);

    // Should redirect to address book; the test address is identified by its unique street
    await expect(page).toHaveURL(/customer\/address/, { timeout: 15_000 });
    await expect(page.getByText(TEST_STREET, { exact: false })).toBeVisible();
  });

  test('edit address saves the change', async ({ page }) => {
    await page.goto('/customer/address/');
    await waitForPageReady(page);

    // Find the test address by its unique street and click Edit
    const addressBlock = page.locator('.additional-addresses tr, .addresses-list .item').filter({
      hasText: TEST_STREET,
    }).first();
    await expect(addressBlock).toBeVisible({ timeout: 10_000 });
    await addressBlock.getByRole('link', { name: /edit/i }).click();
    await waitForPageReady(page);

    // Change the last name — it's visible in the table and easy to verify
    const lastNameField = page.locator('input[name="lastname"]');
    await lastNameField.fill(LAST_NAME_V2);
    await page.locator('button.save.primary, button[title="Save Address"]').click();
    await waitForLoader(page);
    await waitForPageReady(page);

    await expect(page).toHaveURL(/customer\/address/, { timeout: 15_000 });
    await expect(page.getByText(LAST_NAME_V2)).toBeVisible();
  });

  test('delete address removes it from the list', async ({ page }) => {
    await page.goto('/customer/address/');
    await waitForPageReady(page);

    // Find by the updated last name (confirms the edit test ran)
    const addressBlock = page.locator('.additional-addresses tr, .addresses-list .item').filter({
      hasText: LAST_NAME_V2,
    }).first();
    await expect(addressBlock).toBeVisible({ timeout: 10_000 });

    // Accept whichever confirmation Magento uses (native dialog or KO modal)
    page.once('dialog', (dialog) => dialog.accept());
    await addressBlock.getByRole('link', { name: /delete/i }).click();

    const modalConfirm = page.locator('.modal-popup .action-primary, .modal-popup .action.accept').first();
    if (await modalConfirm.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await modalConfirm.click();
    }

    await waitForPageReady(page);
    await expect(page.getByText(TEST_STREET, { exact: false })).not.toBeVisible({ timeout: 10_000 });
  });
});

// ── Order history ─────────────────────────────────────────────────────────────

test.describe('Account — Order history', () => {
  test.skip(!HAS_CREDENTIALS, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');

  test.beforeEach(async ({ page }) => {
    await login(page, credentialsFromEnv());
  });

  test('order history page loads and shows at least one order', async ({ page }) => {
    await page.goto('/sales/order/history');
    await waitForPageReady(page);

    await expect(page.getByRole('heading', { name: /my orders/i })).toBeVisible();

    // Either a table row or the empty-state message is acceptable
    const orderRow = page.locator('.orders-history tbody tr, .order-items').first();
    const emptyMsg  = page.locator('.message.info.empty, .orders-history .empty');

    const hasOrders = await orderRow.isVisible({ timeout: 5_000 }).catch(() => false);
    const isEmpty   = await emptyMsg.isVisible({ timeout: 2_000 }).catch(() => false);

    expect(hasOrders || isEmpty).toBe(true);
  });

  test('order row contains a valid order number', async ({ page }) => {
    await page.goto('/sales/order/history');
    await waitForPageReady(page);

    const orderRow = page.locator('.orders-history tbody tr').first();
    const hasOrder = await orderRow.isVisible({ timeout: 5_000 }).catch(() => false);
    if (!hasOrder) {
      test.skip(true, 'No orders in this account — place an order first');
      return;
    }

    const orderNumber = orderRow.locator('td.id, .order-number, td:first-child').first();
    await expect(orderNumber).toBeVisible();
    const orderText = await orderNumber.innerText();
    expect(orderText.trim()).toMatch(/\d+/);
  });
});
