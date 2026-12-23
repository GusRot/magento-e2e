# Magento 2 E2E tests

Playwright tests for Magento 2, Adobe Commerce and Mage-OS storefronts based on Luma: smoke,
features, checkout and accessibility (WCAG 2.1 AA). Give it a URL and run one command.

## Quick start

Requires Node.js 18+ and a running store.

```bash
git clone https://github.com/GusRot/magento-e2e.git
cd magento-e2e
cp .env.example .env    # set BASE_URL, nothing else is required
npm run e2e
```

The command installs the dependencies and Chromium when missing, checks that the store answers,
finds products and categories to test, runs the suite and prints a summary.
`npm run report` opens the full report, with screenshots, video and a trace for every failure.

## Safe mode and full mode

| Command | What it leaves in the store |
|---|---|
| `npm run e2e` | Guest carts and one failed login for `nobody@example.com`. Saves nothing else. |
| `npm run e2e:full` | Also a test customer, orders, a pending review, a contact message and account changes. |

> **Do not run full mode on production.** It places real orders and the store sends real e-mails.

Full mode registers its own customer and reuses it on later runs (credentials are kept in
`.e2e/`, which is not committed). Orders use Check / Money order; set `TEST_PAYMENT_METHOD` for
another offline method.

## Commands

| Command | Description |
|---|---|
| `npm run e2e` | Everything, safe mode |
| `npm run e2e:full` | Everything, including tests that write data |
| `npm run smoke` | Critical paths only |
| `npm run a11y` | Accessibility only |
| `npm run a11y:strict` | Accessibility, failing on every unmet check |
| `npm run discover` | Show the test data found, without running anything |
| `npm run ui` | Playwright UI, to pick and debug tests (run `discover` first) |
| `npm run report` | Open the last report |

Extra arguments go to Playwright:

```bash
npm run e2e -- tests/smoke/cart.spec.ts
npm run e2e -- -g "minicart"
npm run e2e -- --headed
```

### With Docker

```bash
docker build -t magento-e2e .
docker run --rm --network host --env-file .env \
  -v "$PWD/playwright-report:/app/playwright-report" magento-e2e
```

`--network host` lets the container reach a store running on the same Linux machine. Local domains
from `/etc/hosts` may need `--add-host`.

## Configuration

Values are taken from the shell, then `.env`, then what was discovered from the store.
[`.env.example`](.env.example) documents every variable. The ones you may need:

| Situation | Variables |
|---|---|
| GraphQL is blocked, or you want specific products | `PRODUCT_SIMPLE_URL_KEY`, `PRODUCT_CONFIGURABLE_URL_KEY`, `CATEGORY_URL_KEY`, `SMOKE_SEARCH_TERM`, `URL_SUFFIX` |
| Use an existing customer | `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` |
| Test a valid coupon | `TEST_COUPON_CODE` |
| The store does not ship to Texas, US | `TEST_SHIPPING_*` |
| Staging behind a password or firewall | `HTTP_AUTH_USER`, `HTTP_AUTH_PASSWORD`, `EXTRA_HTTP_HEADERS` |
| A popup covers the page (age gate, newsletter) | `OVERLAY_DISMISS_SELECTORS` |
| The theme replaced Luma's header | `SELECTOR_LOGO`, `SELECTOR_MAIN_NAV`, `SELECTOR_SEARCH_TOGGLE` |

Tests whose requirements are missing are skipped, and the summary says why.

## What is covered

| Folder | Coverage |
|---|---|
| `tests/smoke` | Homepage, search, category (sorting, filters, price range, list mode), simple and configurable products, minicart, cart, login, checkout up to payment |
| `tests/features` | Account, addresses, newsletter, wish list, compare, reviews, contact, coupons, header and menu, product tabs, price consistency, mobile, uncaught JavaScript errors |
| `tests/checkout` | Order placement as customer and as guest |
| `tests/a11y` | axe-core scan of storefront and account pages, plus checks for known Luma defects |

### Accessibility

A stock Luma store does not meet WCAG, so unmet checks are listed as suggestions and do not fail
the run. Each check in `tests/a11y/accessibility.spec.ts` explains the defect and the usual fix.
Once your theme is fixed, use `npm run a11y:strict` to keep it that way.

Automated checks find only part of the problems and do not prove compliance.

## Limitations

- Built for Luma and themes derived from it. Hyvä and headless storefronts are not supported.
- Custom checkouts need changes in `pages/CheckoutPage.ts`.
- Stores with the store code in the URL (`/en/`) are not supported yet.
- CAPTCHA must be disabled for the test environment; it blocks login, contact and reviews.

## Writing tests

- Import `test` and `expect` from `fixtures`, not from `@playwright/test`.
- Read configuration from `helpers/env.ts`.
- Tag any test that saves data in the store with `{ tag: '@writes' }` so safe mode skips it.
- Navigate with `open()`, which waits for Magento's JavaScript. Avoid `networkidle` and
  `isVisible({ timeout })`: the first never settles on real stores and Playwright ignores the
  timeout of the second. Use `appears()` instead.

## License

[MIT](LICENSE)
