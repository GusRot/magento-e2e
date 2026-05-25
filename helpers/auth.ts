/**
 * Authentication helpers for Magento customer login/logout flows.
 */
import { Page, expect } from '@playwright/test';
import { waitForLoader, waitForPageReady } from './magento-waits';

export interface Credentials {
  email: string;
  password: string;
}

/**
 * Log in a customer via the standard Magento login form.
 * Navigates to /customer/account/login, fills the form, and asserts success.
 */
export async function login(page: Page, credentials: Credentials): Promise<void> {
  await page.goto('/customer/account/login');
  await waitForPageReady(page);

  // The login page contains multiple email inputs: the visible form (#email),
  // a hidden IWD/KO form (#customer-email), and a newsletter field.
  // Scope to #login-form and use the VISIBLE field IDs to avoid ambiguity.
  //
  // Luma default field IDs:       #email + #pass,     submit: .action.login.primary
  // Custom theme field IDs:       #email + #password,  submit: .action.login.primary
  // (IWD extension adds a hidden #customer-email / #pass pair inside the same form)
  const loginForm = page.locator('#login-form');
  await loginForm.locator('#email').fill(credentials.email);
  await loginForm.locator('#password').fill(credentials.password);

  // Use the CSS class to target the visible submit button — two "Sign In" buttons
  // exist in the DOM (one for the visible form, one for the hidden IWD form).
  // Luma default: loginForm.getByRole('button', { name: /sign in/i }) — safe when only one button
  await page.locator('.action.login.primary').click();
  await waitForLoader(page);
  await waitForPageReady(page);

  await expect(page).toHaveURL(/customer\/account/, { timeout: 15_000 });
}

/**
 * Log out the currently authenticated customer.
 */
export async function logout(page: Page): Promise<void> {
  await page.goto('/customer/account/logout');
  await waitForPageReady(page);
}

/**
 * Returns true if the current page state indicates a customer is logged in.
 */
export async function isLoggedIn(page: Page): Promise<boolean> {
  const accountLink = page.locator('.customer-name, [data-label="My Account"]').first();
  return accountLink.isVisible({ timeout: 3_000 }).catch(() => false);
}

/**
 * Reads credentials from environment variables.
 * Throws if either variable is missing so tests fail clearly.
 */
export function credentialsFromEnv(): Credentials {
  const email = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'TEST_USER_EMAIL and TEST_USER_PASSWORD must be set in .env to run auth tests.',
    );
  }

  return { email, password };
}
