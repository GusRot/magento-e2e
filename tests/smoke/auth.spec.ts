import { test, expect } from '../../fixtures';
import { login, loginForm, NO_CUSTOMER, submitLogin } from '../../helpers/auth';
import { env } from '../../helpers/env';
import { open } from '../../helpers/magento-waits';

test.describe('Customer authentication', () => {
  test('login page renders its form', async ({ page }) => {
    await open(page, '/customer/account/login');
    const { email, password, submit } = loginForm(page);
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
    await expect(submit).toBeEnabled();
  });

  test('wrong credentials are rejected', async ({ page }) => {
    await submitLogin(page, 'nobody@example.com', 'WrongPassword999!');
    await expect(page.locator('.message-error:visible').first()).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/customer\/account\/login/);
  });

  test('create account page renders its form', async ({ page }) => {
    await open(page, '/customer/account/create');
    const form = page.locator('form.form-create-account');
    await expect(form.locator('input[name="firstname"]')).toBeVisible();
    await expect(form.locator('input[name="email"]')).toBeVisible();
    await expect(form.locator('button.submit')).toBeEnabled();
  });

  test('guests are sent from the account page to login', async ({ page }) => {
    await open(page, '/customer/account/');
    await expect(page).toHaveURL(/customer\/account\/login/);
  });

  test('customer can log in and out', async ({ page }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    await login(page);
    await open(page, '/customer/account/');
    await expect(page).toHaveURL(/customer\/account\/?$/);

    await open(page, '/customer/account/logout');
    await open(page, '/customer/account/');
    await expect(page).toHaveURL(/customer\/account\/login/);
  });
});
