import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { connect, ensureIndexes } from '../src/db.js';
import { seedReferenceData } from '../src/seed.js';
import { createApp } from '../src/app.js';

// Runs against a throwaway database so it never touches real playground data.
const dbName = `playground_test_${Date.now()}`;
let client, db, server, base;

before(async () => {
  ({ client, db } = await connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', dbName));
  await ensureIndexes(db);
  await seedReferenceData(db);
  await new Promise((r) => (server = createApp(db).listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await db.dropDatabase();
  await client.close();
});

// A fresh tester session per call, with bugs on or off.
const tester = (bugs) => {
  const sid = randomUUID();
  return async (method, path, body, extra = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-session-id': sid, 'x-planted-bugs': bugs ? 'on' : 'off', ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: res.status === 204 ? null : await res.json() };
  };
};

test('shop: search is case-sensitive only with bugs on', async () => {
  assert.equal((await tester(true)('GET', '/shop/products?q=pine')).data.length, 0);
  assert.equal((await tester(false)('GET', '/shop/products?q=pine')).data.length, 1);
});

test('shop: coupons stack and €50 misses free shipping only with bugs on', async () => {
  const items = [{ id: 2, q: 1 }, { id: 8, q: 1 }, { id: 5, q: 1 }, { id: 1, q: 0 }]; // 22 + 15.5 + 9.5 = 47
  const on = tester(true), off = tester(false);
  const stacked = await on('POST', '/shop/cart/price', { items, codes: ['PINE10', 'PINE10'] });
  assert.ok(Math.abs(stacked.data.discountRate - 0.2) < 1e-9);
  const once = await off('POST', '/shop/cart/price', { items, codes: ['PINE10', 'PINE10'] });
  assert.ok(Math.abs(once.data.discountRate - 0.1) < 1e-9);
  const exact50 = [{ id: 5, q: 2 }, { id: 8, q: 2 }]; // 19 + 31 = 50
  assert.equal((await on('POST', '/shop/cart/price', { items: exact50, codes: [] })).data.shipping, 4.95); // bug: €50 is not enough
  assert.equal((await off('POST', '/shop/cart/price', { items: exact50, codes: [] })).data.shipping, 0);
  assert.equal((await off('POST', '/shop/cart/price', { items: [{ id: 5, q: 1 }], codes: [] })).data.shipping, 4.95);
});

test('shop: order validates fields, numbers orders and enforces stock only when fixed', async () => {
  const off = tester(false);
  const bad = await off('POST', '/shop/orders', { name: '', email: 'x', postcode: '1', items: [{ id: 5, q: 1 }] });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.data.errors).sort(), ['em', 'fn', 'pc']);
  const ok = { name: 'Ana', email: 'a@b.pt', postcode: '3810-193', payment: 'Bank transfer' };
  assert.equal((await off('POST', '/shop/orders', { ...ok, items: [{ id: 3, q: 99 }] })).status, 422);
  assert.equal((await tester(true)('POST', '/shop/orders', { ...ok, items: [{ id: 3, q: 99 }] })).status, 201);
  const placed = await off('POST', '/shop/orders', { ...ok, items: [{ id: 5, q: 2 }] });
  assert.match(placed.data.orderNumber, /^PP-\d+$/);
});

test('account: lockout after 3 tries with bugs, 5 without; demo login works', async () => {
  const login = (t, pw, email = 'demo@kestrel.test') => t('POST', '/account/login', { email, password: pw });
  const on = tester(true);
  await login(on, 'x'); await login(on, 'x');
  assert.match((await login(on, 'x')).data.message, /locked/);
  const off = tester(false);
  for (let i = 0; i < 4; i++) assert.equal((await login(off, 'x')).status, 401);
  assert.equal((await login(off, 'x')).status, 423);

  const fresh = tester(true);
  assert.equal((await login(fresh, 'Kestrel#2026', 'DEMO@kestrel.test')).status, 401); // case-sensitive bug
  const good = await login(fresh, 'Kestrel#2026');
  assert.equal(good.status, 200);
  const me = await fresh('GET', '/account/me', null, { authorization: `Bearer ${good.data.token}` });
  assert.equal(me.data.user.name, 'Demo User');
  assert.equal(JSON.stringify(me.data).includes('pw'), false);
});

test('account: signup rules differ by mode and /reset restores the demo account', async () => {
  const body = { name: 'N', email: 'n@x.io', password: 'abcde#1', confirm: 'abcde#1', tos: true }; // 7 chars
  assert.equal((await tester(true)('POST', '/account/signup', body)).status, 201);
  assert.ok((await tester(false)('POST', '/account/signup', body)).data.errors.sp);
  const t = tester(true);
  for (let i = 0; i < 3; i++) await t('POST', '/account/login', { email: 'demo@kestrel.test', password: 'x' });
  await t('POST', '/reset');
  assert.equal((await t('POST', '/account/login', { email: 'demo@kestrel.test', password: 'Kestrel#2026' })).status, 200);
});

test('booking: weekend days, breakfast and date rules follow the mode', async () => {
  // 2030-01-04 Fri, 01-05 Sat, 01-06 Sun
  const req = { checkIn: '2030-01-04', checkOut: '2030-01-06', guests: 2, room: 'double', breakfast: true };
  const on = (await tester(true)('POST', '/booking/quote', req)).data;
  const off = (await tester(false)('POST', '/booking/quote', req)).data;
  assert.deepEqual(on.rows.map((r) => r.weekend), [false, true]);
  assert.deepEqual(off.rows.map((r) => r.weekend), [true, true]);
  assert.equal(on.breakfast, 16);
  assert.equal(off.breakfast, 32);
  const backwards = { ...req, checkOut: '2030-01-02' };
  assert.equal((await tester(true)('POST', '/booking/quote', backwards)).data.dateError, '');
  assert.match((await tester(false)('POST', '/booking/quote', backwards)).data.dateError, /after check-in/);
  const rooms = (await tester(true)('GET', '/booking/rooms')).data;
  assert.equal(rooms.find((r) => r.id === 'family').max, 4);
  assert.equal((await tester(false)('GET', '/booking/rooms')).data.find((r) => r.id === 'family').max, 5);
  const ok = await tester(false)('POST', '/booking/bookings', { ...req, name: 'Ana', phone: '+351 912 345 678' });
  assert.match(ok.data.reference, /^RL-\d{5}$/);
});

test('tasks: seeded per session, search/sort/counter follow the mode, undo restores', async () => {
  const on = tester(true), off = tester(false);
  const a = (await on('GET', '/tasks?sort=due')).data;
  assert.equal(a.tasks.length, 5);
  assert.equal(a.left, 4);
  assert.equal((await on('GET', '/tasks?q=insurance')).data.tasks.length, 0);
  assert.equal((await off('GET', '/tasks?q=insurance')).data.tasks.length, 1);
  assert.equal((await on('POST', '/tasks', { t: '   ' })).status, 201);
  assert.equal((await off('POST', '/tasks', { t: '   ' })).status, 422);
  const del = await off('DELETE', '/tasks/1');
  assert.equal((await off('GET', '/tasks')).data.tasks.length, 4);
  await off('POST', '/tasks/restore', { task: del.data });
  assert.equal((await off('GET', '/tasks')).data.tasks.length, 5);
  assert.equal((await off('POST', '/tasks/clear-completed')).data.removed, 1);
});

test('quote: young-driver threshold, monthly surcharge and validation follow the mode', async () => {
  const answers = { age: 25, lic: 5, claims: '0', make: 'Volvo', year: 2022, value: 8000, park: 'street', cover: 'comp', excess: '0', bd: false, cc: false };
  const on = await tester(true)('POST', '/quote/quotes', { answers });
  const off = await tester(false)('POST', '/quote/quotes', { answers });
  assert.equal(on.data.annual, 520 * 1.6);
  assert.equal(off.data.annual, 520);
  assert.ok(Math.abs(on.data.monthly - (832 * 1.08) / 12) < 1e-9);
  assert.equal(off.data.monthly, 520 / 12);
  const v = (bugs) => tester(bugs)('POST', '/quote/validate', { step: 1, data: { age: 20, lic: 10 } });
  assert.deepEqual((await v(true)).data.errors, {});
  assert.ok((await v(false)).data.errors.lic);
});

test('quote: empty answers still get a quote with bugs on, but not when fixed', async () => {
  const blank = { age: '', lic: '', claims: '0', make: '', year: '', value: '', park: 'street', cover: 'comp', excess: '250', bd: false, cc: false };
  assert.equal((await tester(true)('POST', '/quote/quotes', { answers: blank })).status, 201);
  assert.equal((await tester(false)('POST', '/quote/quotes', { answers: blank })).status, 422);
});

test('quote: the claims loading is dropped only for young + new licence + 3+ claims, and only with bugs on', async () => {
  const quote = (bugs, over) => tester(bugs)('POST', '/quote/quotes', { answers: { age: 20, lic: 0, claims: '3+', make: 'Volvo', year: 2022, value: 8000, park: 'street', cover: 'comp', excess: '0', bd: false, cc: false, ...over } });
  assert.equal((await quote(false)).data.annual, 520 + 312 + 130 + 312); // young + new licence + 3 claims
  assert.equal((await quote(true)).data.annual, 520 + 312 + 130); // claims loading missing
  // any single pair of the three conditions is still priced correctly with bugs on
  assert.equal((await quote(true, { age: 30 })).data.annual, 520 + 130 + 312);
  assert.equal((await quote(true, { lic: 5 })).data.annual, 520 + 312 + 312);
  assert.equal((await quote(true, { claims: '1' })).data.annual, 520 + 312 + 130 + 104);
});
