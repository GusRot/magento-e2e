/**
 * Accessibility helpers — axe-core scanning plus "suggestion mode" assertions.
 *
 * SUGGESTION MODE (default)
 * ─────────────────────────
 * The a11y specs document known Luma/Magento accessibility defects. On a store where
 * the fix has NOT been applied yet, they would fail — so by default they never fail.
 * Instead, every unmet expectation is recorded as an `a11y-suggestion` annotation
 * (HTML report and end-of-run summary), building a remediation
 * backlog without breaking the run.
 *
 * Once a fix is applied to the project, run with A11Y_STRICT=true to turn those
 * suggestions into real assertions and lock the improvement in as a regression check:
 *
 *   npm run a11y:strict
 */
import { Page, expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { waitForMagentoJs, waitForPageReady } from './magento-waits';

export const A11Y_STRICT = ['1', 'true', 'yes'].includes((process.env.A11Y_STRICT ?? '').toLowerCase());

/** WCAG 2.1 AA — the conformance level these scans target. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa'];

/**
 * axe rules skipped on every scan. `region` is a known false positive on Magento:
 * its content structure doesn't wrap everything in landmark regions.
 * Override with A11Y_DISABLED_RULES (comma-separated; empty string disables nothing).
 */
export const GLOBAL_DISABLED_RULES = (process.env.A11Y_DISABLED_RULES ?? 'region')
  .split(',')
  .map(rule => rule.trim())
  .filter(Boolean);

export type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;
export type AxeViolation = AxeResults['violations'][number];

/**
 * Record an accessibility improvement suggestion.
 *
 * - Suggestion mode (default): never fails. When `condition` is false, adds an
 *   `a11y-suggestion` annotation to the test and logs the message.
 * - A11Y_STRICT=true: behaves like `expect.soft(condition).toBe(true)`, adding `details`.
 */
export function suggest(condition: boolean, message: string, details = ''): void {
  if (A11Y_STRICT) {
    expect.soft(condition, `${message}${details && `\n${details}`}`).toBe(true);
    return;
  }

  if (!condition) {
    test.info().annotations.push({ type: 'a11y-suggestion', description: message });
  }
}

/** Open a page for an a11y check, skipping the test when the store does not serve it. */
export async function openForA11y(page: Page, path: string): Promise<void> {
  const status = (await page.goto(path))?.status() ?? 0;
  test.skip(status >= 400, `${path} returned HTTP ${status}`);
  await waitForPageReady(page);

  // Some stores defer their scripts until the first interaction
  await page.mouse.move(5, 5);
  await page.mouse.wheel(0, 1);
  await waitForMagentoJs(page);
  await page.waitForTimeout(500);
}

/** Run an axe-core WCAG 2.1 AA scan of the current page. */
export async function scanPage(page: Page): Promise<AxeResults> {
  return new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .disableRules(GLOBAL_DISABLED_RULES)
    // Third-party video embeds contain markup the store cannot control.
    .exclude('iframe[src*="youtube"]')
    .exclude('iframe[src*="youtu.be"]')
    .exclude('iframe[src*="vimeo"]')
    .analyze();
}

/** Human-readable violation list (first 3 nodes per rule). */
export function formatViolations(violations: AxeViolation[], pageName: string): string {
  if (violations.length === 0) {
    return `  ✓ No violations on ${pageName}`;
  }

  return violations
    .map(v =>
      `  [${v.impact?.toUpperCase()}] ${v.id}: ${v.description}\n` +
      v.nodes.slice(0, 3).map(n => `    • ${n.target.join(', ')}`).join('\n'),
    )
    .join('\n');
}

/**
 * Attach the scan to the report and record critical violations as a suggestion (or a failure
 * in strict mode).
 */
export async function reportScan(results: AxeResults, pageName: string): Promise<void> {
  const critical = results.violations.filter(v => v.impact === 'critical');

  await test.info().attach(`violations-${pageName.replace(/\s+/g, '-').toLowerCase()}.txt`, {
    contentType: 'text/plain',
    body: formatViolations(results.violations, pageName),
  });
  await test.info().attach(`axe-${pageName.replace(/\s+/g, '-').toLowerCase()}.json`, {
    contentType: 'application/json',
    body: Buffer.from(JSON.stringify(results, null, 2)),
  });

  // Only critical violations are flagged; the rest stay in the attachments.
  for (const violation of critical) {
    suggest(false, `[critical] ${violation.id}: ${violation.help}`, formatViolations([violation], pageName));
  }
}
