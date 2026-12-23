import { defineConfig, devices } from '@playwright/test';
import { env } from './helpers/env';

const ms = (name: string, fallback: number) => Number(process.env[name] || fallback);

export default defineConfig({
  testDir: './tests',

  // Magento keeps cart and session state server-side, and dev stores are slow: stay serial
  fullyParallel: false,
  workers: 1,

  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,

  // Safe mode never runs tests that leave data behind in the store
  grepInvert: env.fullMode ? undefined : /@writes/,

  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['./reporters/summary.ts'],
    ...(process.env.CI ? [['github'] as ['github']] : []),
  ],

  timeout: ms('PLAYWRIGHT_TIMEOUT', 90_000),
  expect: { timeout: 10_000 },

  use: {
    baseURL: env.baseUrl,
    ignoreHTTPSErrors: true, // self-signed certificates are the norm on local stores
    httpCredentials: env.httpCredentials,
    extraHTTPHeaders: env.extraHeaders,

    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',

    actionTimeout: ms('PLAYWRIGHT_ACTION_TIMEOUT', 15_000),
    navigationTimeout: ms('PLAYWRIGHT_NAVIGATION_TIMEOUT', 45_000),
  },

  outputDir: 'test-results',

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'headed', use: { ...devices['Desktop Chrome'], headless: false, launchOptions: { slowMo: 80 } } },
  ],
});
