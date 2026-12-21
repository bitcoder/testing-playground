import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Keeps docs/quote-business-rules.md and the tests in step, in both directions:
//   - a rule marked with its `@QR-n` tag in the doc must have at least one test carrying it;
//   - a test must not carry a tag for a rule that is missing from the doc, or that the doc calls a gap.
// No browser is involved. The tags are read from Playwright's own test listing, so tags that
// are computed for generated rows count too.
const root = path.resolve(__dirname, '..');

const doc = readFileSync(path.join(root, 'docs/quote-business-rules.md'), 'utf8');
const rows = [...doc.matchAll(/^\| (QR-\d+) \|(.*)$/gm)].map((m) => ({ id: m[1], text: m[2] }));

interface Suite { specs?: { tags?: string[] }[]; suites?: Suite[] }

function taggedRules(): Set<string> {
  // A clean environment so the nested listing does not think it is running inside a worker.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(PW_|PLAYWRIGHT_|TEST_)/.test(k)));
  const out = execFileSync(path.join(root, 'node_modules/.bin/playwright'), ['test', '--list', '--reporter=json'], { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const found = new Set<string>();
  const walk = (s: Suite) => {
    s.specs?.forEach((spec) => spec.tags?.filter((t) => /^QR-\d+$/.test(t)).forEach((t) => found.add(t)));
    s.suites?.forEach(walk);
  };
  (JSON.parse(out) as { suites: Suite[] }).suites.forEach(walk);
  return found;
}

test('every business rule marked as tested has a test, and every tagged test maps to a documented rule', () => {
  const ids = rows.map((r) => r.id);
  expect(new Set(ids).size, 'a rule ID appears twice in the doc').toBe(ids.length);
  expect(ids.length, 'no rules found in the doc').toBeGreaterThan(0);

  const claimed = rows.filter((r) => r.text.includes(`@${r.id}`)).map((r) => r.id).sort();
  const actual = [...taggedRules()].sort();
  expect(claimed.filter((id) => !actual.includes(id)), 'doc says tested, but no test carries the tag').toEqual([]);
  expect(actual.filter((id) => !claimed.includes(id)), 'tests carry a tag the doc does not mark as tested (or the rule is missing)').toEqual([]);
});
