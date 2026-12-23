/**
 * Single source of truth for configuration.
 *
 * Precedence: shell environment > .env > values discovered from the store by
 * `npm run e2e` (cached in .e2e/, see scripts/discover.mjs).
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..');
dotenv.config({ path: path.resolve(ROOT, process.env.ENV_FILE || '.env'), quiet: true });

const baseUrl = (process.env.BASE_URL || 'https://magento.test').replace(/\/+$/, '');

/** Cached values only apply to the store they were read from. */
function readCache(file: string): Record<string, string> {
  try {
    const cache = JSON.parse(fs.readFileSync(path.join(ROOT, '.e2e', file), 'utf8'));
    return cache.baseUrl === baseUrl ? cache.values : {};
  } catch {
    return {};
  }
}

const cached = { ...readCache('store.json'), ...readCache('customer.json') };

const read = (name: string): string => process.env[name] || cached[name] || '';
const flag = (name: string, fallback: boolean): boolean => {
  const value = read(name).toLowerCase();
  return value ? ['1', 'true', 'yes'].includes(value) : fallback;
};
/** URL suffixes may legitimately be empty, so "defined" matters more than "truthy". */
const suffix = (name: string): string => process.env.URL_SUFFIX ?? process.env[name] ?? cached[name] ?? '.html';

export const env = {
  baseUrl,

  /** `full` enables tests tagged @writes (orders, reviews, addresses, contact messages...). */
  fullMode: read('E2E_MODE').toLowerCase() === 'full',

  simpleUrlKey: read('PRODUCT_SIMPLE_URL_KEY'),
  configurableUrlKey: read('PRODUCT_CONFIGURABLE_URL_KEY'),
  categoryUrlKey: read('CATEGORY_URL_KEY'),
  searchTerm: read('SMOKE_SEARCH_TERM') || 'product',
  productSuffix: suffix('PRODUCT_URL_SUFFIX'),
  categorySuffix: suffix('CATEGORY_URL_SUFFIX'),

  userEmail: read('TEST_USER_EMAIL'),
  userPassword: read('TEST_USER_PASSWORD'),
  hasCustomer: !!(read('TEST_USER_EMAIL') && read('TEST_USER_PASSWORD')),
  guestEmail: read('TEST_GUEST_EMAIL') || 'e2e-guest@example.com',
  couponCode: read('TEST_COUPON_CODE'),
  paymentMethod: read('TEST_PAYMENT_METHOD') || 'checkmo',

  guestCheckout: flag('GUEST_CHECKOUT_ENABLED', true),
  reviewsEnabled: flag('REVIEWS_ENABLED', true),
  wishlistEnabled: flag('WISHLIST_ENABLED', true),
  compareEnabled: flag('COMPARE_ENABLED', true),
  paymentEnabled: flag('PAYMENT_METHOD_ENABLED', true),

  address: {
    firstName: read('TEST_SHIPPING_FIRSTNAME') || 'Test',
    lastName: read('TEST_SHIPPING_LASTNAME') || 'User',
    street: read('TEST_SHIPPING_STREET') || '123 Main St',
    city: read('TEST_SHIPPING_CITY') || 'Austin',
    postcode: read('TEST_SHIPPING_POSTCODE') || '78701',
    countryCode: read('TEST_SHIPPING_COUNTRY') || 'US',
    region: read('TEST_SHIPPING_STATE') || 'Texas',
    phone: read('TEST_SHIPPING_PHONE') || '5125550100',
  },

  /** Selector overrides for themes that replace Luma's header markup. */
  selectors: {
    logo: read('SELECTOR_LOGO') || '.page-header .logo, .page-header a[aria-label="store logo"]',
    mainNav: read('SELECTOR_MAIN_NAV') || 'nav.navigation',
    searchToggle: read('SELECTOR_SEARCH_TOGGLE') || '.block-search [data-role="minisearch-label"]',
  },
  overlaySelectors: read('OVERLAY_DISMISS_SELECTORS').split(',').map(s => s.trim()).filter(Boolean),

  httpCredentials: read('HTTP_AUTH_USER')
    ? { username: read('HTTP_AUTH_USER'), password: read('HTTP_AUTH_PASSWORD') }
    : undefined,
  extraHeaders: JSON.parse(read('EXTRA_HTTP_HEADERS') || '{}') as Record<string, string>,
};

export type Address = typeof env.address;
