import { test, expect } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { env } from '../../helpers/env';
import { appears, clickAndConfirm, open, waitForMessage } from '../../helpers/magento-waits';

test.describe('Account sections', () => {
  test.skip(!env.hasCustomer, NO_CUSTOMER);

  const sections = [
    { name: 'order history', path: '/sales/order/history/', content: '.orders-history, .message.info.empty' },
    { name: 'address book', path: '/customer/address/', content: '.block-addresses-default, .form-address-edit' },
    { name: 'account information', path: '/customer/account/edit/', content: 'form.form-edit-account' },
    { name: 'newsletter', path: '/newsletter/manage/', content: 'input[name="is_subscribed"]' },
  ];

  test('sidebar sections open and render', async ({ page }) => {
    await login(page);
    for (const { name, path, content } of sections) {
      await test.step(name, async () => {
        await open(page, '/customer/account/');
        const link = page.locator(`.sidebar .nav.items a[href*="${path.replace(/\/$/, '')}"]`).first();
        await expect(link).toBeVisible();
        await link.click();
        await expect(page.locator(content).first()).toBeVisible();
      });
    }
  });

  test('address can be added, edited and deleted', { tag: '@writes' }, async ({ page }) => {
    const street = `${Date.now()} Playwright Ave`;
    await login(page);

    // The first address becomes the default one, which cannot be deleted: make sure one exists
    await open(page, '/customer/address/');
    const hasDefault = await page.locator('.box-address-billing').isVisible();
    const add = async (line: string) => {
      await open(page, '/customer/address/new/');
      const form = page.locator('form.form-address-edit');
      await form.locator('[name="firstname"]').fill(env.address.firstName);
      await form.locator('[name="lastname"]').fill(env.address.lastName);
      await form.locator('[name="telephone"]').fill(env.address.phone);
      await form.locator('[name="street[]"], [name="street[0]"]').first().fill(line);
      await form.locator('[name="country_id"]').selectOption(env.address.countryCode);
      if (await appears(form.locator('[name="region_id"]'))) {
        await form.locator('[name="region_id"]').selectOption({ label: env.address.region });
      } else if (await form.locator('[name="region"]').isVisible()) {
        await form.locator('[name="region"]').fill(env.address.region);
      }
      await form.locator('[name="city"]').fill(env.address.city);
      await form.locator('[name="postcode"]').fill(env.address.postcode);
      await form.locator('button.save').click();
      await waitForMessage(page);
    };
    if (!hasDefault) {
      await add(env.address.street);
    }
    await add(street);

    const row = page.locator('.block-addresses-list tr, .block-addresses-list .item').filter({ hasText: street });
    await expect(row).toBeVisible();

    await row.locator('.action.edit').click();
    await page.locator('form.form-address-edit [name="lastname"]').fill('Edited');
    await page.locator('form.form-address-edit button.save').click();
    await waitForMessage(page);
    await expect(row).toContainText('Edited');

    await clickAndConfirm(page, row.locator('.action.delete'));
    await expect(row).toHaveCount(0, { timeout: 20_000 });
  });

  test('newsletter subscription can be toggled and restored', { tag: '@writes' }, async ({ page }) => {
    await login(page);
    const checkbox = page.locator('input[name="is_subscribed"]');
    const toggle = async () => {
      await open(page, '/newsletter/manage/');
      const before = await checkbox.isChecked();
      await checkbox.setChecked(!before);
      await page.locator('.form-newsletter-manage button.save').click();
      await waitForMessage(page);
      await open(page, '/newsletter/manage/');
      expect(await checkbox.isChecked()).toBe(!before);
    };
    await toggle();
    await toggle();
  });
});
