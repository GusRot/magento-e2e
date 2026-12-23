/**
 * Works out what to test by asking the store itself (public GraphQL, read-only), so only
 * BASE_URL has to be configured. Every query is optional: older versions lack some fields
 * and some stores block GraphQL, in which case the matching tests skip themselves.
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const cacheDir = root => path.join(root, '.e2e');

function writeCache(root, file, baseUrl, values) {
  fs.mkdirSync(cacheDir(root), { recursive: true });
  fs.writeFileSync(path.join(cacheDir(root), file), JSON.stringify({ baseUrl, values }, null, 2), { mode: 0o600 });
}

function readCache(root, file, baseUrl) {
  try {
    const cache = JSON.parse(fs.readFileSync(path.join(cacheDir(root), file), 'utf8'));
    return cache.baseUrl === baseUrl ? cache.values : null;
  } catch {
    return null;
  }
}

async function graphql(http, query, variables = {}) {
  try {
    const response = await http.post('/graphql', { data: { query, variables }, timeout: 45_000 });
    const body = await response.json();
    return { data: body.errors ? null : body.data, error: body.errors?.[0]?.message };
  } catch (error) {
    return { data: null, error: error.message.split('\n')[0] };
  }
}

async function storeConfig(http, field) {
  const { data } = await graphql(http, `{ storeConfig { ${field} } }`);
  return data ? data.storeConfig[field] : undefined;
}

async function pageContains(http, url, marker) {
  const response = await http.get(url, { timeout: 45_000 }).catch(() => null);
  return !!response?.ok() && marker.test(await response.text());
}

/** First candidate (max 8 tried) whose storefront page really renders `marker`. */
async function firstWorking(http, candidates, toUrl, marker) {
  for (const candidate of candidates.slice(0, 8)) {
    if (await pageContains(http, toUrl(candidate), marker)) {
      return candidate;
    }
  }
  return undefined;
}

export async function discover(http, { root, baseUrl }) {
  const values = {};
  const set = (key, value) => { if (value !== undefined) values[key] = String(value ?? ''); };
  const asFlag = value => (value === undefined || value === null ? undefined : value === true || value === '1' || value === 1);

  const [productSuffix, categorySuffix, guest, reviews, wishlist, checkmo] = await Promise.all([
    'product_url_suffix', 'category_url_suffix', 'is_guest_checkout_enabled',
    'product_reviews_enabled', 'magento_wishlist_general_is_enabled', 'check_money_order_enabled',
  ].map(field => storeConfig(http, field)));

  set('PRODUCT_URL_SUFFIX', productSuffix);
  set('CATEGORY_URL_SUFFIX', categorySuffix);
  set('GUEST_CHECKOUT_ENABLED', asFlag(guest));
  set('REVIEWS_ENABLED', asFlag(reviews));
  set('WISHLIST_ENABLED', asFlag(wishlist));
  if (!process.env.TEST_PAYMENT_METHOD) {
    set('PAYMENT_METHOD_ENABLED', asFlag(checkmo));
  }

  const pSuffix = process.env.URL_SUFFIX ?? (productSuffix === undefined ? '.html' : productSuffix ?? '');
  const cSuffix = process.env.URL_SUFFIX ?? (categorySuffix === undefined ? '.html' : categorySuffix ?? '');

  const productQuery = `query ($page: Int!) {
    products(filter: { price: { from: "1" } }, pageSize: 50, currentPage: $page) {
      page_info { total_pages }
      items { __typename name url_key stock_status ... on CustomizableProductInterface { options { required } } }
    }
  }`;
  const items = [];
  let error;
  for (let page = 1, pages = 1; page <= Math.min(pages, 6); page++) {
    const result = await graphql(http, productQuery, { page });
    error ??= result.error;
    if (!result.data) break;
    items.push(...result.data.products.items.filter(Boolean));
    pages = result.data.products.page_info.total_pages;
    if (['SimpleProduct', 'ConfigurableProduct'].every(type => items.some(item => item.__typename === type))) break;
  }

  const buyable = type => items.filter(item =>
    item.__typename === type && item.url_key && item.stock_status === 'IN_STOCK' && !item.options?.some(o => o.required));
  const productUrl = item => `/${item.url_key}${pSuffix}`;
  const simple = await firstWorking(http, buyable('SimpleProduct'), productUrl, /id="product-addtocart-button"/);
  const configurable = await firstWorking(http, buyable('ConfigurableProduct'), productUrl, /id="product-addtocart-button"/);
  set('PRODUCT_SIMPLE_URL_KEY', simple?.url_key);
  set('PRODUCT_CONFIGURABLE_URL_KEY', configurable?.url_key);

  const word = (simple ?? configurable)?.name.split(/[^\p{L}]+/u).sort((a, b) => b.length - a.length)[0];
  set('SMOKE_SEARCH_TERM', word || undefined);

  const { data: categoryData, error: categoryError } = await graphql(http,
    '{ categories(filters: {}, pageSize: 200) { items { url_path product_count children_count } } }');
  error ??= categoryError;
  const categories = (categoryData?.categories.items ?? [])
    .filter(category => category.url_path && category.product_count > 1)
    // Leaf categories list products directly; more products exercise the toolbar better.
    .sort((a, b) => (a.children_count > 0) - (b.children_count > 0) || b.product_count - a.product_count);
  const category = await firstWorking(http, categories, c => `/${c.url_path}${cSuffix}`, /class="[^"]*product-item/);
  set('CATEGORY_URL_KEY', category?.url_path);

  writeCache(root, 'store.json', baseUrl, values);
  return { values, error };
}

/** Full mode only: reuse, or register, a throwaway customer so account tests need no setup. */
export async function ensureCustomer(http, { root, baseUrl }) {
  const existing = readCache(root, 'customer.json', baseUrl);
  if (existing) {
    const { data } = await graphql(http,
      'mutation ($e: String!, $p: String!) { generateCustomerToken(email: $e, password: $p) { token } }',
      { e: existing.TEST_USER_EMAIL, p: existing.TEST_USER_PASSWORD });
    if (data) return { email: existing.TEST_USER_EMAIL };
  }

  if (await storeConfig(http, 'create_account_confirmation') === true) {
    return { error: 'the store requires e-mail confirmation' };
  }

  const email = `e2e-${Date.now()}@example.com`;
  const password = `E2e!${randomBytes(9).toString('hex')}Aa1`;
  const { data, error } = await graphql(http,
    'mutation ($input: CustomerInput!) { createCustomer(input: $input) { customer { email } } }',
    { input: { firstname: 'E2E', lastname: 'Tester', email, password } });
  if (!data) return { error };

  writeCache(root, 'customer.json', baseUrl, { TEST_USER_EMAIL: email, TEST_USER_PASSWORD: password });
  return { email, created: true };
}
