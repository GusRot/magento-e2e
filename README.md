# Magento 2 — E2E Smoke Tests

Playwright + TypeScript smoke test suite for a Magento 2 Luma-based storefront.
Validates critical storefront functionality against a running local environment.

---

## Requirements

- Node.js 18+
- Docker stack running (`docker-compose up -d` from the project root)
- Magento accessible at `https://magento.test`

---

## Setup

```bash
# From the project root
cd e2e

# Install dependencies
npm install

# Download the Chromium browser
npm run install:browsers

# Copy and configure environment variables
cp .env.example .env
```

Edit `.env` with your values (see [Environment Variables](#environment-variables) below).

---

## Running Tests

| Command | Description |
|---|---|
| `npm run test:smoke` | Run all smoke tests headless (CI-style) |
| `npm run test:smoke:headed` | Run with a visible browser window |
| `npm run test:smoke:debug` | Step-through debugger (Playwright Inspector) |
| `npm run test:ui` | Interactive Playwright UI — pick and run individual tests |
| `npm run test:report` | Open the last HTML test report |

### Target a different URL without editing `.env`

```bash
BASE_URL=https://staging.example.com npm run test:smoke
```

---

## Environment Variables

Defined in `.env` (copy from `.env.example`). The `.env` file is gitignored — never commit credentials.

| Variable | Required | Description | Example |
|---|---|---|---|
| `BASE_URL` | No | Storefront base URL (no trailing slash) | `https://magento.test` |
| `TEST_USER_EMAIL` | For auth/checkout tests | Customer account email | `roni_cost@example.com` |
| `TEST_USER_PASSWORD` | For auth/checkout tests | Customer account password | `Test1234!` |
| `CATEGORY_URL_KEY` | For category/cart/checkout tests | URL key of a category with products | `gear` |
| `PRODUCT_SIMPLE_URL_KEY` | For product/cart/checkout tests | URL key of an enabled simple product | `joust-duffle-bag` |
| `PRODUCT_CONFIGURABLE_URL_KEY` | For configurable product tests | URL key of an enabled configurable product | `test-configurable-product` |
| `SMOKE_SEARCH_TERM` | No (defaults to `product`) | A term that returns results in search | `bag` |

Tests that depend on a missing env variable are **skipped automatically** — they won't fail, they'll be marked as skipped with a clear message.

---

## Project Structure

```
e2e/
├── playwright.config.ts          # Playwright configuration
├── .env.example                  # Environment variable template
│
├── fixtures/
│   └── index.ts                  # Extended test fixtures — injects page objects
│
├── helpers/
│   ├── magento-waits.ts          # Magento-specific wait utilities
│   ├── auth.ts                   # Login / logout helpers
│   ├── cart.ts                   # Cart and minicart helpers
│   └── navigation.ts             # Page navigation helpers
│
├── pages/                        # Page Object Models
│   ├── BasePage.ts               # Shared header, search, message locators
│   ├── HomePage.ts
│   ├── CategoryPage.ts
│   ├── ProductPage.ts
│   ├── CartPage.ts
│   ├── CheckoutPage.ts
│   └── SearchResultsPage.ts
│
└── tests/
    └── smoke/
        ├── homepage.spec.ts      # 5 tests
        ├── category.spec.ts      # 4 tests
        ├── product.spec.ts       # 5 tests
        ├── cart.spec.ts          # 7 tests
        ├── search.spec.ts        # 4 tests
        ├── auth.spec.ts          # 6 tests
        └── checkout.spec.ts      # 4 tests
```

---

## Test Inventory

### `homepage.spec.ts` — Homepage (5 tests)

| Test | What it validates |
|---|---|
| loads with HTTP 200 and correct title | Page returns a successful response |
| renders the page header with logo and navigation | Header, logo, and nav menu are visible |
| renders the footer | Footer is present |
| search input is accessible and interactive | Search field is visible and editable |
| minicart toggle is visible | Cart icon is present in the header |

---

### `category.spec.ts` — Category Page (4 tests)

> Requires `CATEGORY_URL_KEY`

| Test | What it validates |
|---|---|
| opens and renders product grid | Page title and product grid are visible |
| displays at least one product | At least one product card is rendered |
| has a working toolbar | Sort/filter toolbar is present |
| first product link navigates to a PDP | Clicking a product card opens a valid PDP |

---

### `product.spec.ts` — Product Detail Page (5 tests)

> Simple product tests require `PRODUCT_SIMPLE_URL_KEY`
> Configurable product tests require `PRODUCT_CONFIGURABLE_URL_KEY`

| Test | Suite | What it validates |
|---|---|---|
| renders product name, price, and add-to-cart button | Simple | Core PDP elements are visible |
| product gallery is visible | Simple | Image gallery renders |
| add simple product to cart shows success message | Simple | Add to cart flow completes; success message and counter increment |
| renders swatch options | Configurable | Swatch attribute UI is present |

---

### `cart.spec.ts` — Cart & Minicart (7 tests)

> Requires `PRODUCT_SIMPLE_URL_KEY`

| Test | Suite | What it validates |
|---|---|---|
| minicart toggle opens the sidebar | Minicart | Clicking the cart icon opens the sidebar |
| minicart counter reflects added item | Minicart | Counter badge shows a non-zero quantity |
| "View and Edit Cart" link navigates to cart page | Minicart | Link takes user to `/checkout/cart` |
| cart page loads and shows cart table | Cart page | Cart table and item rows are visible |
| cart page shows order summary with subtotal | Cart page | Order summary renders with a dollar amount |
| "Proceed to Checkout" button is visible and enabled | Cart page | CTA button is interactive |
| shows empty cart message when no items are present | Empty cart | Empty-cart state is handled gracefully |

---

### `search.spec.ts` — Search (4 tests)

> Uses `SMOKE_SEARCH_TERM` (defaults to `product`)

| Test | What it validates |
|---|---|
| submitting a search term navigates to search results page | URL changes to `/catalogsearch/result` |
| search results page renders an H1 heading | Page title is rendered |
| search with a known term returns at least one product | Results grid has at least one item |
| search for a nonsense string shows no-results message | No-results state is handled gracefully |

---

### `auth.spec.ts` — Customer Authentication (6 tests)

> Requires `TEST_USER_EMAIL` and `TEST_USER_PASSWORD`

| Test | What it validates |
|---|---|
| login page is reachable and renders the form | Form fields and submit button are present |
| valid credentials log in and redirect to account dashboard | Successful login redirects to `/customer/account` |
| invalid credentials show an error message | Wrong password triggers an error message |
| logged-in customer can access account dashboard | Account page is accessible after login |
| customer can log out | Logout completes and session is cleared |
| create account page is reachable | Registration form renders correctly |

---

### `checkout.spec.ts` — Checkout (4 tests)

> Requires `PRODUCT_SIMPLE_URL_KEY`
> Authenticated checkout test also requires `TEST_USER_EMAIL` / `TEST_USER_PASSWORD`

| Test | Suite | What it validates |
|---|---|---|
| checkout page loads with the shipping step active | Guest | Checkout KO SPA boots and shows the shipping step |
| guest checkout renders email and address fields | Guest | Required form fields are present |
| cart page shows Proceed to Checkout button leading to /checkout | Guest | CTA navigates to `/checkout` |
| logged-in customer reaches checkout with address form or saved address | Authenticated | Authenticated checkout renders correctly |

---

### `checkout/checkout-flow.spec.ts` — Full Checkout Flow

> Requires `PRODUCT_SIMPLE_URL_KEY`, `TEST_USER_EMAIL`, `TEST_USER_PASSWORD`
> Guest flow requires `TEST_GUEST_EMAIL`

End-to-end order placement through the full Magento checkout SPA using **Check / Money Order** as the payment method.

| Test | Suite | What it validates |
|---|---|---|
| place order — saved address, first shipping method, Check/Money Order | Authenticated | Full flow: login → clear cart → add product → checkout → select shipping → payment → place order → verify success page and order number |
| place order — guest, fill address, first shipping method, Check/Money Order | Guest | Full guest flow with address form, shipping, and payment *(skipped until `TEST_GUEST_EMAIL` is set)* |

**Test timeout:** 120 s (overrides the default 60 s — the full flow requires login, cart operations, and two checkout steps).

---

## Failure Artifacts

On any test failure Playwright automatically saves:

| Artifact | Location |
|---|---|
| Screenshot | `test-results/<test-name>/test-failed-1.png` |
| Video | `test-results/<test-name>/video.webm` |
| Trace | `test-results/<test-name>/trace.zip` |

View a trace file interactively:

```bash
npx playwright show-trace test-results/<test-name>/trace.zip
```

---

## Debugging

```bash
# Open Playwright Inspector — step through actions, inspect selectors
npm run test:smoke:debug

# Run a single spec file
npx playwright test tests/smoke/cart.spec.ts

# Run tests matching a name pattern
npx playwright test -g "minicart"

# Interactive UI mode — filter, run, and inspect tests visually
npm run test:ui
```

---

## Magento-Specific Notes

### Why `workers: 1`?
Magento's cart and session state is stored server-side. Running tests in parallel can cause cart collisions between test workers. All tests run serially to avoid this.

### Handling Knockout.js rendering
Magento 2 uses Knockout.js for the minicart, checkout, and customer sections. These render asynchronously after the initial page load. The helpers in `helpers/magento-waits.ts` handle this:

- `waitForPageReady()` — chains `domcontentloaded → loader cleared → networkidle`
- `waitForLoader()` — waits for `.loading-mask` to appear and disappear
- `waitForKoScope()` — waits for a specific KO component scope to render its children
- `waitForCustomerData()` — waits for async customer/cart section XHR to settle

### Selector strategy
Tests prefer Playwright's semantic locators (`getByRole`, `getByLabel`) and fall back to stable Magento structural CSS classes (`.product-item`, `#product-addtocart-button`) only when no ARIA role is available.

### Luma default vs custom theme comments
Where the selector or interaction pattern differs from vanilla Luma, a comment in the form `// Luma default: ...` shows what to restore when adapting these tests to a standard Luma store. The active code reflects the custom theme behavior.

---

## Future: CI Pipeline

When ready to run in CI, example configuration for Bitbucket Pipelines:

```yaml
- step:
    name: E2E Smoke Tests
    image: mcr.microsoft.com/playwright:v1.49.0-jammy
    caches:
      - node
    script:
      - cd e2e
      - npm ci
      - BASE_URL=$STAGING_URL
        TEST_USER_EMAIL=$TEST_EMAIL
        TEST_USER_PASSWORD=$TEST_PASS
        CATEGORY_URL_KEY=gear
        PRODUCT_SIMPLE_URL_KEY=joust-duffle-bag
        SMOKE_SEARCH_TERM=bag
        npx playwright test tests/smoke/ tests/checkout/
    artifacts:
      - e2e/playwright-report/**
      - e2e/test-results/**
```

Store `STAGING_URL`, `TEST_EMAIL`, and `TEST_PASS` as repository CI variables — never hardcode them in the pipeline file.
