export type Value = string | number | boolean;
export type Factors = Record<string, readonly Value[]>;
export type Row<F extends Factors> = { [K in keyof F]: F[K][number] };

const combinations = (n: number, k: number, start = 0): number[][] =>
  k === 0 ? [[]] : Array.from({ length: n - start }, (_, i) => start + i).flatMap((c) => combinations(n, k - 1, c + 1).map((rest) => [c, ...rest]));

const product = (sizes: number[]): number[][] =>
  sizes.reduce<number[][]>((acc, size) => acc.flatMap((prefix) => Array.from({ length: size }, (_, v) => [...prefix, v])), [[]]);

const key = (cols: number[], vals: number[]) => `${cols.join(',')}|${vals.join(',')}`;

/**
 * Generates a covering set of the given strength: every combination of values of any
 * `strength` factors appears in at least one row (2 = pairwise, 3 = three-way).
 * Greedy and deterministic, so the same factors always give the same rows and the
 * generated test titles stay stable.
 */
export function covering<F extends Factors>(factors: F, strength = 2): Row<F>[] {
  const names = Object.keys(factors) as (keyof F & string)[];
  const values = names.map((n) => factors[n]);
  const columnSets = combinations(names.length, Math.min(strength, names.length));

  const uncovered = new Set<string>();
  for (const cols of columnSets) for (const vals of product(cols.map((c) => values[c].length))) uncovered.add(key(cols, vals));

  const rows: number[][] = [];
  while (uncovered.size) {
    // Seed the row with the first combination still uncovered, then fill the rest greedily.
    const [colsText, valsText] = [...uncovered][0].split('|');
    const row: (number | undefined)[] = names.map(() => undefined);
    colsText.split(',').map(Number).forEach((c, i) => { row[c] = Number(valsText.split(',')[i]); });

    for (let k = 0; k < names.length; k++) {
      if (row[k] !== undefined) continue;
      let best = 0;
      let bestGain = -1;
      for (let x = 0; x < values[k].length; x++) {
        row[k] = x;
        const gain = columnSets.filter((cols) => cols.includes(k) && cols.every((c) => row[c] !== undefined) && uncovered.has(key(cols, cols.map((c) => row[c] as number)))).length;
        if (gain > bestGain) { best = x; bestGain = gain; }
      }
      row[k] = best;
    }
    const done = row as number[];
    for (const cols of columnSets) uncovered.delete(key(cols, cols.map((c) => done[c])));
    rows.push(done);
  }
  return rows.map((r) => Object.fromEntries(names.map((n, i) => [n, values[i][r[i]]])) as Row<F>);
}

export const pairwise = <F extends Factors>(factors: F): Row<F>[] => covering(factors, 2);

/** Combinations of the given strength that no row covers. Empty means the set is complete. */
export function uncoveredCombinations<F extends Factors>(factors: F, rows: Row<F>[], strength = 2): string[] {
  const names = Object.keys(factors);
  const missing: string[] = [];
  for (const cols of combinations(names.length, Math.min(strength, names.length)))
    for (const vals of product(cols.map((c) => factors[names[c]].length))) {
      const wanted = cols.map((c, i) => [names[c], factors[names[c]][vals[i]]] as const);
      if (!rows.some((r) => wanted.every(([n, v]) => (r as Record<string, Value>)[n] === v))) missing.push(wanted.map(([n, v]) => `${n}=${v}`).join(' & '));
    }
  return missing;
}
