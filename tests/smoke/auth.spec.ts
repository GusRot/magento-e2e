import { test, expect } from '../../fixtures';
import { login, logout, credentialsFromEnv } from '../../helpers/auth';
import { waitForPageReady } from '../../helpers/magento-waits';

test.describe('Customer authentication', () => {
  test.skip(
    !process.env.TEST_USER_EMAIL || !process.env.TEST_USER_PASSWORD,
    'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env to enable auth tests',
  );

  test('login page is reachable and renders the form', async ({ page }) => {
    await page.goto('/customer/account/login');
    await waitForPageReady(page);

    // Luma default heading: /sign in/i  (some themes title it "Sign In")
    // Custom theme: page H1 is "Customer Login"
    await expect(page.getByRole('heading', { name: /customer login/i })).toBeVisible();

    // Multiple email inputs exist on this page (hidden IWD form, newsletter).
    // Scope to #login-form and assert only the VISIBLE field IDs.
    // Luma default: page.getByLabel('Email') and page.getByLabel('Password') — safe on vanilla Luma
    // Custom theme: #email (visible) and #password (visible) inside #login-form
    const loginForm = page.locator('#login-form');
    await expect(loginForm.locator('#email')).toBeVisible();
    await expect(loginForm.locator('#password')).toBeVisible();

    // Two "Sign In" buttons exist (one for the hidden IWD form).
    // Target the visible primary button by its CSS class.
    // Luma default: page.getByRole('button', { name: /sign in/i })
    await expect(page.locator('.action.login.primary')).toBeVisible();
  });

  test('valid credentials log in and redirect to account dashboard', async ({ page }) => {
    const credentials = credentialsFromEnv();
    await login(page, credentials);

    await expect(page).toHaveURL(/customer\/account/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /my account/i })).toBeVisible();
  });

  test('invalid credentials show an error message', async ({ page }) => {
    await page.goto('/customer/account/login');
    await waitForPageReady(page);

    const loginForm = page.locator('#login-form');
    await loginForm.locator('#email').fill('invalid@example.com');
    // Luma default password field ID: #pass
    await loginForm.locator('#password').fill('WrongPassword999!');
    await page.locator('.action.login.primary').click();
    await waitForPageReady(page);

    const errorMsg = page.locator('.message-error, .field-error, .mage-error').first();
    await expect(errorMsg).toBeVisible({ timeout: 10_000 });
  });

  test('logged-in customer can access account dashboard', async ({ page }) => {
    const credentials = credentialsFromEnv();
    await login(page, credentials);

    await page.goto('/customer/account');
    await waitForPageReady(page);

    await expect(page.getByRole('heading', { name: /my account/i })).toBeVisible();
  });

  test('customer can log out', async ({ page }) => {
    const credentials = credentialsFromEnv();
    await login(page, credentials);
    await logout(page);

    await expect(page).not.toHaveURL(/customer\/account\/(?!login)/);
  });

  test('create account page is reachable', async ({ page }) => {
    await page.goto('/customer/account/create');
    await waitForPageReady(page);

    // Luma default heading: "Create New Account" → /create (?:new )?account/i
    // Custom theme:         "Create New Customer Account" — /create.*account/i covers both
    await expect(page.getByRole('heading', { name: /create.*account/i })).toBeVisible();
    await expect(page.getByLabel('First Name', { exact: false })).toBeVisible();
    // Scoped to the create-account form to avoid the newsletter email field
    await expect(page.locator('.form-create-account').getByLabel('Email', { exact: false })).toBeVisible();
  });
});
