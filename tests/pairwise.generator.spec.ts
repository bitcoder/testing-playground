import { expect, test } from '@playwright/test';
import { covering, pairwise, uncoveredCombinations } from './support/pairwise';

// No browser involved: this guards the generator the pairwise and three-way suites rely on.
test.describe('covering-array generator', () => {
  const factors = { room: ['a', 'b', 'c'], guests: [1, 2, 3, 4, 5], extra: [false, true], nights: [1, 2, 3] } as const;
  const fullProduct = 3 * 5 * 2 * 3;

  test('pairwise rows cover every pair with far fewer rows than the full product', { tag: '@pairwise' }, () => {
    const rows = pairwise(factors);
    expect(uncoveredCombinations(factors, rows, 2)).toEqual([]);
    expect(rows.length).toBeLessThan(fullProduct);
  });

  test('three-way rows cover every triple, and need more rows than pairwise', { tag: '@threeway' }, () => {
    const rows = covering(factors, 3);
    expect(uncoveredCombinations(factors, rows, 3)).toEqual([]);
    expect(rows.length).toBeGreaterThan(pairwise(factors).length);
    expect(rows.length).toBeLessThan(fullProduct);
  });

  test('a pairwise set does not cover every triple (that is why 3-way bugs escape it)', { tag: ['@pairwise', '@threeway'] }, () => {
    expect(uncoveredCombinations(factors, pairwise(factors), 3).length).toBeGreaterThan(0);
  });

  test('is deterministic, so generated test titles stay stable', { tag: ['@pairwise', '@threeway'] }, () => {
    expect(covering(factors, 3)).toEqual(covering(factors, 3));
  });
});
