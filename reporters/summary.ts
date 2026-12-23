import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';

/** Prints why tests were skipped and which accessibility suggestions were found. */
export default class SummaryReporter implements Reporter {
  private skipped = new Map<string, number>();
  /** Suggestion → tests that reported it. Theme-wide defects show up on every page. */
  private suggestions = new Map<string, Set<string>>();

  onTestEnd(test: TestCase, result: TestResult): void {
    if (result.status === 'skipped') {
      const reason = result.annotations.find(a => a.type === 'skip')?.description ?? 'an earlier step failed';
      this.skipped.set(reason, (this.skipped.get(reason) ?? 0) + 1);
    }
    for (const { type, description } of result.annotations) {
      if (type === 'a11y-suggestion' && description) {
        this.suggestions.set(description, (this.suggestions.get(description) ?? new Set()).add(test.title));
      }
    }
  }

  onEnd(): void {
    if (this.skipped.size) {
      console.log('\nSkipped:');
      this.skipped.forEach((count, reason) => console.log(`  ${count} × ${reason}`));
    }
    if (this.suggestions.size) {
      console.log(`\n${this.suggestions.size} accessibility suggestions (they do not fail the run; details in the report):`);
      this.suggestions.forEach((tests, message) => {
        const where = tests.size > 1 ? `  (${tests.size} tests)` : '';
        console.log(`  - ${message.replace(/\n/g, '\n    ')}${where}`);
      });
    }
  }

  printsToStdio(): boolean {
    return false;
  }
}
