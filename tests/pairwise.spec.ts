import { expect, test } from './support/fixtures';
import { covering, pairwise } from './support/pairwise';

/**
 * Pairwise coverage of the booking and quote forms.
 *
 * Each generated row is checked against the CORRECT behavior (an independent oracle),
 * once with the planted bugs off and once with them on:
 *   - bugs off: every row must pass;
 *   - bugs on : only rows that hit B5, B7 or Q2 may fail. Those rows are declared with
 *               test.fail(), so Playwright reports an error if one of them unexpectedly
 *               passes or if any other row fails. That makes "fails on exactly these
 *               combinations" a checked fact rather than a claim.
 *
 * A three-way suite (every triple of values) follows for the quote wizard. It exists because Q7
 * only fires for one specific combination of three values, which the pairwise rows never hit.
 *
 * E2E_PAIRWISE_RAW=1 drops the expected-failure markers so the real failures show in red.
 */
const RAW = !!process.env.E2E_PAIRWISE_RAW;
const pad = (n: number) => String(n).padStart(2, '0');
const label = (row: Record<string, unknown>) => Object.entries(row).map(([k, v]) => `${k}=${v}`).join(', ');

// ---------------------------------------------------------------- booking

const ROOMS = {
  'Single room': { rate: 60, max: 1 },
  'Double room': { rate: 85, max: 2 },
  'Family suite': { rate: 120, max: 5 },
} as const;
type RoomName = keyof typeof ROOMS;

const BOOKING = {
  room: Object.keys(ROOMS) as RoomName[],
  guests: [1, 2, 3, 4, 5],
  breakfast: [false, true],
  nights: [1, 2, 3],
} as const;

// Stays start on a Monday and last at most 3 nights (Mon to Wed), so they never include a
// Friday, Saturday or Sunday night and the weekend-rate bug (B6) cannot influence a row.
const CHECK_IN = '2030-01-07';
const checkOut = (nights: number) => `2030-01-${pad(7 + nights)}`;

type BookingRow = { room: RoomName; guests: number; breakfast: boolean; nights: number };

/** The bugs this combination should trigger while the planted bugs are on. */
function bookingBugs(r: BookingRow): string[] {
  const hits: string[] = [];
  if (r.room === 'Family suite' && r.guests === 5) hits.push('B5'); // suite wrongly capped at 4
  if (r.breakfast && r.guests >= 2) hits.push('B7'); // breakfast charged per night, not per guest
  return hits;
}

const euro = (v: number) => `€${v.toFixed(2)}`;

for (const mode of ['off', 'on'] as const) {
  test.describe(`Pairwise booking, planted bugs ${mode}`, () => {
    test.use({ bugMode: mode });

    (pairwise(BOOKING) as BookingRow[]).forEach((row, i) => {
      const bugs = bookingBugs(row);
      test(`BK-${pad(i + 1)} · ${label(row)}`, { tag: ['@pairwise', ...bugs.map((b) => `@${b}`)] }, async ({ booking }) => {
        if (mode === 'on' && bugs.length) {
          test.info().annotations.push({ type: 'bug', description: bugs.join(' + ') });
          test.fail(!RAW, `Expected to fail while ${bugs.join(' and ')} ${bugs.length > 1 ? 'are' : 'is'} planted`);
        }
        const { rate, max } = ROOMS[row.room];
        const expectedTotal = row.nights * rate + (row.breakfast ? 8 * row.guests * row.nights : 0);

        await booking.goto();
        await booking.setDates(CHECK_IN, checkOut(row.nights));
        await booking.chooseRoom(row.room);
        await booking.setGuests(row.guests);
        if (row.breakfast) await booking.addBreakfast();

        // Over-capacity combinations must be flagged, valid ones must not. The price is
        // still shown either way, so it is always checked.
        if (row.guests > max) await expect.soft(booking.guestError).toHaveText(`The ${row.room.toLowerCase()} sleeps up to ${max}.`);
        else await expect.soft(booking.guestError).toBeEmpty();
        await expect.soft(booking.total).toHaveText(euro(expectedTotal));
      });
    });
  });
}

// ------------------------------------------------------------------ quote

const COVER = { tp: 300, tpft: 380, comp: 520 } as const;
const QUOTE = {
  age: [20, 30, 60],
  licenceYears: [0, 2, 5, 40],
  claims: ['0', '1', '3+'],
  cover: ['tp', 'tpft', 'comp'],
  excess: ['0', '250', '500'],
  carValue: [8000, 20000],
  parking: ['street', 'garage'],
} as const;

type QuoteRow = { age: number; licenceYears: number; claims: '0' | '1' | '3+'; cover: keyof typeof COVER; excess: '0' | '250' | '500'; carValue: number; parking: 'street' | 'garage' };

// Ages 20, 30 and 60 keep clear of the 25-year-old boundary (Q1), and the monthly price
// (Q6) is deliberately not asserted: it is wrong on every quote, so it would fail every row.
const licenceTooLong = (r: QuoteRow) => r.licenceYears > r.age - 17;
// Q7: young (under 25) AND new licence (under 2 years) AND 3+ claims, all three at once.
const highRisk = (r: QuoteRow) => r.age < 25 && r.licenceYears < 2 && r.claims === '3+';
/** The business rules (docs/quote-business-rules.md) a generated row exercises, from its own values. */
function quoteRules(r: QuoteRow): string[] {
  if (licenceTooLong(r)) return ['QR-2', 'QR-11'];
  const rules = ['QR-3', 'QR-7', 'QR-8', 'QR-9', 'QR-16', 'QR-25'];
  if (r.age < 25) rules.push('QR-17');
  if (r.licenceYears < 2) rules.push('QR-18');
  if (r.claims !== '0') rules.push('QR-19');
  if (r.carValue > 10000) rules.push('QR-20');
  if (r.parking === 'garage') rules.push('QR-22');
  if (r.excess !== '0') rules.push('QR-23');
  return rules;
}
const quoteBugs = (r: QuoteRow): string[] => (licenceTooLong(r) ? ['Q2'] : highRisk(r) ? ['Q7'] : []);

/** The annual price the wizard should show when the planted bugs are off. */
function expectedAnnual(r: QuoteRow): number {
  const base = COVER[r.cover];
  let p = base;
  if (r.age < 25) p += base * 0.6;
  if (r.licenceYears < 2) p += base * 0.25;
  const claims = r.claims === '3+' ? 3 : Number(r.claims);
  if (claims) p += base * 0.2 * claims;
  if (r.carValue > 10000) p += (r.carValue - 10000) * 0.01;
  if (r.parking === 'garage') p += -p * 0.05;
  if (r.excess === '250') p += -p * 0.05;
  if (r.excess === '500') p += -p * 0.1;
  return p;
}

const quotePairs = pairwise(QUOTE) as QuoteRow[];
const quoteTriples = covering(QUOTE, 3) as QuoteRow[];

/** Registers one quote suite per bug mode for the given generated rows. */
function quoteSuite(name: string, prefix: string, rows: QuoteRow[], tags: string[]) {
  for (const mode of ['off', 'on'] as const) {
    test.describe(`${name}, planted bugs ${mode}`, () => {
      test.use({ bugMode: mode });

      rows.forEach((row, i) => {
        const bugs = quoteBugs(row);
        test(`${prefix}-${pad(i + 1)} · ${label(row)}`, { tag: [...tags, ...bugs.map((b) => `@${b}`), ...quoteRules(row).map((r) => `@${r}`)] }, async ({ quote }) => {
          if (mode === 'on' && bugs.length) {
            test.info().annotations.push({ type: 'bug', description: bugs.join(' + ') });
            test.fail(!RAW, `Expected to fail while ${bugs.join(' and ')} is planted`);
          }
          await quote.goto();
          await quote.fillDriver({ age: row.age, licenceYears: row.licenceYears });
          await quote.selectClaims(row.claims);
          await quote.next('Next: your car');

          if (licenceTooLong(row)) {
            // A licence cannot be older than the driver can legally drive: the wizard must stop here.
            await expect(quote.fieldError('licence')).toHaveText('Years holding a licence cannot be more than your age minus 17.');
            await expect(quote.heading('About the main driver')).toBeVisible();
            return;
          }

          await quote.fillCar({ make: 'Volvo', year: new Date().getFullYear() - 3, value: row.carValue });
          await quote.selectParking(row.parking);
          await quote.next('Next: cover');
          await quote.chooseCover(row.cover);
          await quote.selectExcess(row.excess);
          await quote.next('See my quote');
          await expect(quote.annualPrice).toHaveText(euro(expectedAnnual(row)));
        });
      });
    });
  }
}

quoteSuite('Pairwise quote', 'QT', quotePairs, ['@pairwise']);
quoteSuite('Three-way quote', 'QT3', quoteTriples, ['@threeway']);

// Q7 needs all three of (young, new licence, 3+ claims). Pinning that the pairwise rows never
// contain the combination keeps the demonstration honest: if the generator ever changed and
// started hitting it, this would say so instead of silently weakening the point.
test.describe('Q7 only appears at three-way strength', () => {
  test('the pairwise quote rows never exercise the Q7 combination', { tag: '@pairwise' }, () => {
    expect(quotePairs.filter(highRisk)).toEqual([]);
  });

  test('the three-way quote rows do', { tag: '@threeway' }, () => {
    expect(quoteTriples.filter(highRisk).length).toBeGreaterThan(0);
  });
});
