import { test, type Fixtures } from './fixtures';

/** What a bug case can use. Page objects are cheap: none of them navigates until asked to. */
export type BugFixtures = Pick<Fixtures, 'page' | 'shop' | 'account' | 'booking' | 'tasks' | 'quote'>;
type Body = (fixtures: BugFixtures) => Promise<void>;

interface BugCase {
  /** The sentence from bugs.md, shown in the report as an annotation. */
  description: string;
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
export function bug(title: string, { description, buggy, fixed }: BugCase): void {
  test.describe(title, { annotation: { type: 'bug', description } }, () => {
    test.describe('planted bugs on', { tag: '@bug' }, () => {
      // E2E_BUGGY_AGAINST=fixed is the mirror check: every defect test must fail on the correct site.
      test.use({ bugMode: process.env.E2E_BUGGY_AGAINST === 'fixed' ? 'off' : 'on' });
      test('defect is present', run(buggy));
    });
    test.describe('planted bugs off', { tag: '@fixed' }, () => {
      // E2E_FIXED_AGAINST=buggy runs the correct-behavior assertions against the buggy site,
      // so every one of them should fail. That proves the tests really catch the defects.
      test.use({ bugMode: process.env.E2E_FIXED_AGAINST === 'buggy' ? 'on' : 'off' });
      test('behaves correctly', run(fixed));
    });
  });
}

export { test };
