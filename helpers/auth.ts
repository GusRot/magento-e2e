import { Locator, Page, expect } from '@playwright/test';
import { env } from './env';
import { open, waitForPageReady } from './magento-waits';

export const NO_CUSTOMER = 'Needs a customer: run "npm run e2e:full" or set TEST_USER_EMAIL / TEST_USER_PASSWORD';

/** The login page form. Matched by field name: its ids changed between Magento versions. */
export function loginForm(page: Page): { form: Locator; email: Locator; password: Locator; submit: Locator } {
  const form = page.locator('form:has(input[name="login[username]"])').first();
  return {
    form,
    email: form.locator('input[name="login[username]"]'),
    password: form.locator('input[name="login[password]"]'),
    submit: form.locator('button.login.primary'),
  };
}

export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await open(page, '/customer/account/login');
  const login = loginForm(page);
  await login.email.fill(email);
  await login.password.fill(password);
  await login.submit.click();
}

/** Log in as the configured customer and assert it worked. */
export async function login(page: Page): Promise<void> {
  await submitLogin(page, env.userEmail, env.userPassword);
  // The login page also lives under /customer/account, so exclude it explicitly
  await expect(page, 'Login failed').not.toHaveURL(/customer\/account\/login/, { timeout: 20_000 });
  await waitForPageReady(page);
}
