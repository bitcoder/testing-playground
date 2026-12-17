import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Keeps bugs.md and the automated tests in step: every documented bug must have a test,
// and every test must point at a documented bug. No browser is involved.
const root = path.resolve(__dirname, '..');

const documented = [...readFileSync(path.join(root, 'bugs.md'), 'utf8').matchAll(/^\| ([SABTQ]\d+) \|/gm)].map((m) => m[1]);

const specSources = readdirSync(__dirname)
  .filter((f) => f.endsWith('.spec.ts') && f !== path.basename(__filename))
  .map((f) => readFileSync(path.join(__dirname, f), 'utf8'));
const automated = specSources.flatMap((src) => [
  ...[...src.matchAll(/^\s*bug\('([SABTQ]\d+)'/gm)].map((m) => m[1]),
  ...[...src.matchAll(/tag: '@([SABTQ]\d+)'/g)].map((m) => m[1]),
]);

test('every bug in bugs.md has a test, and every test maps to a bug in bugs.md', () => {
  expect(new Set(documented).size, 'bugs.md should not list an ID twice').toBe(documented.length);
  expect(documented.length, 'no bug IDs found in bugs.md').toBeGreaterThan(0);

  const tested = new Set(automated);
  expect(documented.filter((id) => !tested.has(id)), 'documented bugs without a test').toEqual([]);
  expect([...tested].filter((id) => !documented.includes(id)), 'tests for bugs not in bugs.md').toEqual([]);
});
