import { test, expect } from '../../fixtures';
import { login, NO_CUSTOMER } from '../../helpers/auth';
import { env } from '../../helpers/env';
import { open } from '../../helpers/magento-waits';

const MENU_LINK = `${env.selectors.mainNav} li.level0 > a`;

test.describe('Header', () => {
  test('logo returns to the homepage', async ({ homePage, page }) => {
    await open(page, '/customer/account/login');
    await homePage.logo.click();
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/?$/);
  });

  test('menu opens a category', async ({ homePage, page }) => {
    await homePage.goto();
    const link = page.locator(MENU_LINK).first();
    test.skip(await link.count() === 0, 'No standard Magento menu (custom mega menu?)');
    const href = await link.getAttribute('href');
    await link.click();
    await page.waitForURL(url => url.pathname === new URL(href!, env.baseUrl).pathname);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  });

  test('submenu opens on hover and links to a subcategory', async ({ homePage, page }) => {
    await homePage.goto();
    const parent = page.locator(`${env.selectors.mainNav} li.level0.parent`).first();
    test.skip(await parent.count() === 0, 'The menu has no standard submenus');
    await parent.hover();
    const child = parent.locator('.submenu li.level1 > a').first();
    await expect(child).toBeVisible();
    const href = await child.getAttribute('href');
    await child.click();
    await page.waitForURL(url => url.pathname === new URL(href!, env.baseUrl).pathname);
  });

  test('customer menu links to the account and logs out', async ({ page }) => {
    test.skip(!env.hasCustomer, NO_CUSTOMER);
    await login(page);
    await open(page, '/');
    const toggle = page.locator('.page-header .customer-welcome .action.switch').first();
    test.skip(await toggle.count() === 0, 'No standard Luma customer menu');
    await toggle.click();
    const menu = page.locator('.page-header .customer-menu').first();
    await expect(menu.locator('a[href*="/customer/account"]').first()).toBeVisible();
    await menu.locator('a[href*="/customer/account/logout"]').click();
    await page.waitForURL(/logout/);
    await open(page, '/customer/account/');
    await expect(page).toHaveURL(/customer\/account\/login/);
  });
});
