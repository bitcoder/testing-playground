import { test, type Fixtures } from './fixtures';

/** What a bug case can use. Page objects are cheap: none of them navigates until asked to. */
export type BugFixtures = Pick<Fixtures, 'page' | 'shop' | 'account' | 'booking' | 'tasks' | 'quote'>;
type Body = (fixtures: BugFixtures) => Promise<void>;

/** The identifier from bugs.md: S1 (shop), A1 (account), B1 (booking), T1 (tasks), Q1 (quote). */
export type BugId = `${'S' | 'A' | 'B' | 'T' | 'Q'}${number}`;

/** A business rule from docs/quote-business-rules.md, for example QR-17. */
export type RuleId = `QR-${number}`;

interface BugCase {
  /** The sentence from bugs.md, shown in the report as an annotation. */
  description: string;
  /** Business rules the assertions check; they become `@QR-n` tags. */
  rules?: RuleId[];
  /** Asserts the defect IS present (planted bugs on). */
  buggy: Body;
  /** Asserts the correct behavior (planted bugs off), the reference version. */
  fixed: Body;
}

// Playwright only sets up the fixtures that a test destructures in its own signature,
// so this wrapper destructures them all and hands the bundle to the shared body.
const run = (body: Body) => async ({ page, shop, account, booking, tasks, quote }: BugFixtures) =>
  body({ page, shop, account, booking, tasks, quote });

/**
 * Registers one documented bug as two tests:
 *   - "defect is present"  runs with planted bugs on and proves the bug reproduces;
 *   - "behaves correctly"  runs with planted bugs off and proves what the right behavior is.
 * Together they show the bug and the contract it breaks, and they fail loudly if
 * either mode drifts (for example if someone accidentally fixes a planted bug).
 */
export function bug(id: BugId, title: string, { description, rules = [], buggy, fixed }: BugCase): void {
  const ruleTags = rules.map((r) => `@${r}`);
  // The id is in the title, in the annotation and as a tag, so `--grep @S3` runs one bug.
  test.describe(`${id} · ${title}`, { annotation: { type: 'bug', description: `${id}: ${description}` } }, () => {
    test.describe('planted bugs on', { tag: ['@bug', `@${id}`, ...ruleTags] }, () => {
      // E2E_BUGGY_AGAINST=fixed is the mirror check: every defect test must fail on the correct site.
      test.use({ bugMode: process.env.E2E_BUGGY_AGAINST === 'fixed' ? 'off' : 'on' });
      test('defect is present', run(buggy));
    });
    test.describe('planted bugs off', { tag: ['@fixed', `@${id}`, ...ruleTags] }, () => {
      // E2E_FIXED_AGAINST=buggy runs the correct-behavior assertions against the buggy site,
      // so every one of them should fail. That proves the tests really catch the defects.
      test.use({ bugMode: process.env.E2E_FIXED_AGAINST === 'buggy' ? 'on' : 'off' });
      test('behaves correctly', run(fixed));
    });
  });
}

export { test };
