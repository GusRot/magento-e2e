#!/usr/bin/env node
/**
 * One-command runner: installs what is missing, checks the store, discovers test data, runs.
 *
 *   npm run e2e                    safe mode: nothing the merchant would notice
 *   npm run e2e:full               also places orders, submits forms, uses a test customer
 *   npm run e2e -- tests/smoke     anything else is passed on to `playwright test`
 *
 * Flags: --full  --a11y-strict  --headed  --discover (print the discovered data and stop)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const args = process.argv.slice(2);
const takeFlag = name => {
  const index = args.indexOf(name);
  if (index >= 0) args.splice(index, 1);
  return index >= 0;
};
const full = takeFlag('--full');
const strict = takeFlag('--a11y-strict');
const headed = takeFlag('--headed');
const discoverOnly = takeFlag('--discover');

const step = message => console.log(`\n▸ ${message}`);
const fail = message => { console.error(`\n✖ ${message}\n`); process.exit(1); };
const run = (command, commandArgs, options = {}) =>
  spawnSync(command, commandArgs, { stdio: 'inherit', ...options }).status ?? 1;

if (Number(process.versions.node.split('.')[0]) < 18) {
  fail(`Node.js 18 or newer is required (found ${process.versions.node}).`);
}

// ── Dependencies ─────────────────────────────────────────────────────────────

const installed = () => fs.existsSync('node_modules/@playwright/test') && fs.existsSync('node_modules/@axe-core/playwright');
if (!installed()) {
  step('Installing dependencies');
  if (run('npm', ['ci', '--no-audit', '--no-fund'], { shell: process.platform === 'win32' }) !== 0) {
    fail('npm ci failed.');
  }
}

const playwrightCli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const { chromium, request } = await import('@playwright/test');
if (!fs.existsSync(chromium.executablePath())) {
  step('Downloading Chromium');
  if (run(process.execPath, [playwrightCli, 'install', 'chromium']) !== 0) {
    fail('Could not download Chromium.');
  }
}

// ── Configuration ────────────────────────────────────────────────────────────

const envFile = process.env.ENV_FILE || '.env';
if (!process.env.BASE_URL && !fs.existsSync(envFile)) {
  fail(`No ${envFile} file. Run: cp .env.example .env   and set BASE_URL.`);
}
const { default: dotenv } = await import('dotenv');
dotenv.config({ path: path.resolve(root, envFile), quiet: true });

let store;
try {
  store = new URL(process.env.BASE_URL);
} catch {
  fail(`BASE_URL must be a full URL such as https://magento.test (found "${process.env.BASE_URL ?? ''}").`);
}
if (store.pathname !== '/') {
  fail('BASE_URL must not contain a path. Stores with the store code in the URL are not supported yet.');
}
const baseUrl = store.origin;
process.env.BASE_URL = baseUrl;
if (full) process.env.E2E_MODE = 'full';
if (strict) process.env.A11Y_STRICT = 'true';
const fullMode = process.env.E2E_MODE?.toLowerCase() === 'full';

// ── Store check and discovery ────────────────────────────────────────────────

step(`Checking ${baseUrl}`);
let extraHTTPHeaders = {};
try {
  extraHTTPHeaders = JSON.parse(process.env.EXTRA_HTTP_HEADERS || '{}');
} catch {
  fail('EXTRA_HTTP_HEADERS must be a JSON object.');
}
const http = await request.newContext({
  baseURL: baseUrl,
  ignoreHTTPSErrors: true,
  extraHTTPHeaders,
  httpCredentials: process.env.HTTP_AUTH_USER
    ? { username: process.env.HTTP_AUTH_USER, password: process.env.HTTP_AUTH_PASSWORD ?? '' }
    : undefined,
});

const home = await http.get('/', { timeout: 60_000 }).catch(error =>
  fail(`Could not reach the store: ${error.message.split('\n')[0]}`));
if (!home.ok()) {
  const hint = home.status() === 401 ? ' Set HTTP_AUTH_USER and HTTP_AUTH_PASSWORD.'
    : home.status() === 403 ? ' A firewall may be blocking automated traffic; see EXTRA_HTTP_HEADERS.' : '';
  fail(`The homepage returned HTTP ${home.status()}.${hint}`);
}
if (new URL(home.url()).origin !== baseUrl) {
  fail(`The store redirects to ${new URL(home.url()).origin}. Use that as BASE_URL.`);
}
if (!/mage\/|Magento_|text\/x-magento-init/.test(await home.text())) {
  console.warn('  ! This page does not look like a Magento storefront; expect failures.');
}

step('Discovering test data');
const { discover, ensureCustomer } = await import('./discover.mjs');
const { values, error } = await discover(http, { root, baseUrl });
for (const key of ['PRODUCT_SIMPLE_URL_KEY', 'PRODUCT_CONFIGURABLE_URL_KEY', 'CATEGORY_URL_KEY', 'SMOKE_SEARCH_TERM']) {
  const value = process.env[key] ? `${process.env[key]}  (.env)` : values[key];
  console.log(`  ${key.padEnd(30)} ${value ?? 'not found: related tests will be skipped'}`);
}
if (error) console.warn(`  ! GraphQL: ${error}. Missing values can be set in ${envFile}.`);

if (fullMode && !discoverOnly && !(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD)) {
  const customer = await ensureCustomer(http, { root, baseUrl });
  console.log(`  ${'Test customer'.padEnd(30)} ${customer.email ?? `not available (${customer.error}): account tests will be skipped`}`);
}
await http.dispose();
if (discoverOnly) process.exit(0);

// ── Run ──────────────────────────────────────────────────────────────────────

step(fullMode
  ? `Running in FULL mode: this creates orders, reviews and messages on ${baseUrl}`
  : 'Running in safe mode (use "npm run e2e:full" to include orders, forms and account changes)');
const status = run(process.execPath, [playwrightCli, 'test', `--project=${headed ? 'headed' : 'chromium'}`, ...args]);
console.log('\nFull report: npm run report\n');
process.exit(status);
