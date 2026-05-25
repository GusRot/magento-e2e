import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const BASE_URL = process.env.BASE_URL ?? 'https://magento.test';
const TIMEOUT = Number(process.env.PLAYWRIGHT_TIMEOUT ?? 60_000);
const ACTION_TIMEOUT = Number(process.env.PLAYWRIGHT_ACTION_TIMEOUT ?? 15_000);
const NAVIGATION_TIMEOUT = Number(process.env.PLAYWRIGHT_NAVIGATION_TIMEOUT ?? 30_000);

export default defineConfig({
  testDir: './tests',

  // Magento sessions and cart state can conflict across workers — keep serial
  fullyParallel: false,
  workers: 1,

  // Fail fast on CI if tests are accidentally left in `.only`
  forbidOnly: !!process.env.CI,

  // Retry flaky tests once in CI; iterate locally without retries
  retries: process.env.CI ? 2 : 0,

  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ...(process.env.CI ? [['github'] as ['github']] : []),
  ],

  // Global test timeout (Magento pages can be slow, especially locally)
  timeout: TIMEOUT,

  use: {
    baseURL: BASE_URL,

    // Self-signed certs are common in local Magento dev environments
    ignoreHTTPSErrors: true,

    // Capture artifacts on failure for debugging
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',

    // Per-action and per-navigation timeouts
    actionTimeout: ACTION_TIMEOUT,
    navigationTimeout: NAVIGATION_TIMEOUT,
  },

  outputDir: 'test-results',

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], headless: true },
    },
    {
      name: 'headed',
      use: {
        ...devices['Desktop Chrome'],
        headless: false,
        // Slowing down slightly makes headed runs easier to observe
        launchOptions: { slowMo: 80 },
      },
    },
  ],
});
