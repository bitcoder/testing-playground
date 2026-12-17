// Reference data shared by every tester. Idempotent: safe to run on every start.
export const PRODUCTS = [
  { id: 1, n: 'Granite trail flask', c: 'Kitchen', p: 18.5, s: 12, col: '#6c8a7a', sh: 'f' },
  { id: 2, n: 'Pine wool beanie', c: 'Clothing', p: 22, s: 30, col: '#2f5d50', sh: 'b' },
  { id: 3, n: 'Two-person dome tent', c: 'Camping', p: 149, s: 4, col: '#e9c46a', sh: 't' },
  { id: 4, n: 'Trail lantern', c: 'Camping', p: 34.9, s: 0, col: '#f4a261', sh: 'l' },
  { id: 5, n: 'Enamel camp mug', c: 'Kitchen', p: 9.5, s: 55, col: '#e76f51', sh: 'm' },
  { id: 6, n: 'Rain shell jacket', c: 'Clothing', p: 89, s: 7, col: '#264653', sh: 'j' },
  { id: 7, n: 'Folding stove kit', c: 'Kitchen', p: 41, s: 9, col: '#8d99ae', sh: 's' },
  { id: 8, n: 'Merino hiking socks', c: 'Clothing', p: 15.5, s: 40, col: '#a98467', sh: 'k' },
];

export const COUPONS = [{ code: 'PINE10', percent: 10 }];

// `bugMax` is the (wrong) capacity advertised while planted bugs are on.
export const ROOMS = [
  { id: 'single', n: 'Single room', d: 'Sleeps 1, garden view', p: 60, max: 1 },
  { id: 'double', n: 'Double room', d: 'Sleeps 2, lagoon view', p: 85, max: 2 },
  { id: 'family', n: 'Family suite', d: 'Sleeps up to 5, two bedrooms', p: 120, max: 5, bugMax: 4 },
];

export const DEMO_USER = { email: 'demo@kestrel.test', password: 'Kestrel#2026', name: 'Demo User', bio: 'Storing holiday photos.' };

const pad = (n) => String(n).padStart(2, '0');
export const dmy = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const off = (n) => {
  const t = new Date();
  return dmy(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n));
};

export const sampleTasks = () => [
  { id: 1, t: 'Renew car insurance', due: off(0), p: 1, done: false },
  { id: 2, t: 'Book dentist appointment', due: off(-2), p: 2, done: false },
  { id: 3, t: 'Water the plants', due: off(1), p: 3, done: true },
  { id: 4, t: 'Prepare sprint demo', due: off(12), p: 1, done: false },
  { id: 5, t: 'Return library books', due: off(35), p: 3, done: false },
];

export async function seedReferenceData(db) {
  const upsert = (coll, key, docs) =>
    db.collection(coll).bulkWrite(docs.map((d) => ({ replaceOne: { filter: { [key]: d[key] }, replacement: d, upsert: true } })));
  await Promise.all([
    upsert('products', 'id', PRODUCTS),
    upsert('coupons', 'code', COUPONS),
    upsert('rooms', 'id', ROOMS),
    // Order numbers start at PP-10482. Only set on first run.
    db.collection('counters').updateOne({ _id: 'orders' }, { $setOnInsert: { n: 0 } }, { upsert: true }),
  ]);
}
