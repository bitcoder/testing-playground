import { Router } from 'express';
import { requireSession, wrap } from '../lib/http.js';

const eur = (v) => '€' + v.toFixed(2);
const COVER = { tp: 300, tpft: 380, comp: 520 };

function validate(step, d, bugs) {
  const errors = {};
  const year = new Date().getFullYear();
  if (step === 1) {
    const a = +d.age;
    const l = d.lic;
    if (d.age === '' || d.age == null || a < 18 || a > 85) errors.age = 'Enter an age from 18 to 85.';
    // BUG: nothing stops a licence being held for longer than the driver could legally drive
    if (l === '' || l == null || +l < 0) errors.lic = 'Enter how many years you have held a licence.';
    else if (!bugs && a && +l > a - 17) errors.lic = 'Years holding a licence cannot be more than your age minus 17.';
  }
  if (step === 2) {
    const y = +d.year;
    const v = +d.value;
    if (!d.make) errors.make = 'Choose a make.';
    // BUG: a car can be made in the future
    if (!y || y < 1980 || (!bugs && y > year)) errors.year = `Enter a year from 1980 to ${year}.`;
    if (!v || v < 500 || v > 150000) errors.value = 'Enter a value from €500 to €150,000.';
  }
  return errors;
}

function price(S, bugs) {
  const base = COVER[S.cover];
  if (!base) return null;
  let p = base;
  const L = [['Base cover', eur(base)]];
  const add = (label, v) => {
    p += v;
    L.push([label, (v < 0 ? '−' : '+') + eur(Math.abs(v))]);
  };
  // BUG: 25-year-olds are charged the young driver loading
  if (bugs ? S.age <= 25 : S.age < 25) add('Young driver', base * 0.6);
  if (S.lic < 2) add('New licence', base * 0.25);
  const c = S.claims === '3+' ? 3 : +S.claims;
  // BUG: a young driver with a new licence and 3+ claims loses the claims loading
  // (only this three-way combination: each pair of the three is priced correctly)
  const dropClaims = bugs && S.age < 25 && S.lic < 2 && S.claims === '3+';
  if (c && !dropClaims) add(`${S.claims} claim${c > 1 ? 's' : ''}`, base * 0.2 * c);
  if (S.value > 10000) add('Car value', (S.value - 10000) * 0.01);
  if (new Date().getFullYear() - S.year > 15) add('Older car', -p * 0.1);
  if (S.park === 'garage') add('Garage parking', -p * 0.05);
  if (S.excess === '250') add('€250 excess', -p * 0.05);
  if (S.excess === '500') add('€500 excess', -p * 0.1);
  if (S.bd) add('Breakdown cover', 35);
  if (S.cc) add('Courtesy car', 25);
  // BUG: monthly instalments carry an 8% surcharge although the page says "no extra cost"
  return { annual: p, monthly: (p * (bugs ? 1.08 : 1)) / 12, lines: L };
}

export default function quoteRoutes(db) {
  const r = Router();

  r.post('/validate', wrap(async (req, res) => {
    const step = Number(req.body?.step);
    res.json({ errors: validate(step, req.body?.data ?? {}, req.bugs) });
  }));

  r.post('/quotes', requireSession, wrap(async (req, res) => {
    const a = req.body?.answers ?? {};
    const S = {
      age: +a.age, lic: +a.lic, claims: String(a.claims ?? '0'), make: a.make, year: +a.year, value: +a.value,
      park: a.park, cover: a.cover, excess: String(a.excess ?? '0'), bd: !!a.bd, cc: !!a.cc,
    };
    const errors = { ...validate(1, { age: a.age, lic: a.lic }, req.bugs), ...validate(2, { make: S.make, year: a.year, value: a.value }, req.bugs) };
    // BUG: skipping steps via the stepper yields a quote built from empty answers
    const q = !req.bugs && Object.keys(errors).length ? null : price(S, req.bugs);
    if (!q) return res.status(422).json({ errors, message: 'Some answers are missing or invalid.' });
    const reference = `QI-${Math.floor(Math.random() * 9e5 + 1e5)}`;
    await db.collection('quotes').insertOne({ sessionId: req.sessionId, reference, answers: S, annual: q.annual, monthly: q.monthly, createdAt: new Date() });
    res.status(201).json({ reference, ...q });
  }));

  return r;
}
