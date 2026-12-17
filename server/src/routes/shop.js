import { Router } from 'express';
import { nextSequence } from '../db.js';
import { requireSession, strip, wrap } from '../lib/http.js';

export default function shopRoutes(db) {
  const r = Router();
  const products = () => db.collection('products');

  r.get('/products', wrap(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const cat = String(req.query.category ?? '');
    const sort = String(req.query.sort ?? '');
    const all = await products().find().sort({ id: 1 }).toArray();
    // BUG: search is case-sensitive
    let list = all.filter((x) => (req.bugs ? x.n.includes(q) : x.n.toLowerCase().includes(q.toLowerCase())) && (!cat || x.c === cat));
    if (sort === 'lo') list = [...list].sort((a, b) => a.p - b.p);
    if (sort === 'hi') list = [...list].sort((a, b) => b.p - a.p);
    res.json(list.map(strip));
  }));

  r.post('/coupons/apply', wrap(async (req, res) => {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const applied = Array.isArray(req.body?.applied) ? req.body.applied : [];
    if (!code) return res.json({ ok: false, message: 'Enter a code first.', applied });
    const coupon = await db.collection('coupons').findOne({ code });
    if (!coupon) return res.json({ ok: false, message: 'That code is not valid.', applied });
    // BUG: the same coupon can be applied again and again
    if (!req.bugs && applied.includes(code)) return res.json({ ok: false, message: `${code} is already applied.`, applied });
    res.json({ ok: true, message: `${code} applied: ${coupon.percent}% off.`, applied: [...applied, code] });
  }));

  async function price(items, codes, bugs) {
    const byId = new Map((await products().find().toArray()).map((p) => [p.id, p]));
    const lines = (Array.isArray(items) ? items : [])
      .map((i) => ({ p: byId.get(Number(i.id)), q: Math.trunc(Number(i.q)) || 0 }))
      .filter((l) => l.p);
    const subtotal = lines.reduce((a, l) => a + l.p.p * l.q, 0);

    const wanted = Array.isArray(codes) ? codes.map((c) => String(c).toUpperCase()) : [];
    const coupons = new Map((await db.collection('coupons').find({ code: { $in: wanted } }).toArray()).map((c) => [c.code, c.percent]));
    // BUG: every application of a coupon counts, so discounts stack
    const effective = bugs ? wanted : [...new Set(wanted)];
    const discountRate = effective.reduce((a, c) => a + (coupons.get(c) || 0) / 100, 0);

    const discount = subtotal * discountRate;
    const after = subtotal - discount;
    // BUG: orders of exactly €50 do not get free shipping
    const shipping = lines.length === 0 ? 0 : (bugs ? after > 50 : after >= 50) ? 0 : 4.95;
    return { lines, subtotal, discountRate, discount, shipping, total: after + shipping };
  }

  r.post('/cart/price', wrap(async (req, res) => {
    const { lines, ...totals } = await price(req.body?.items, req.body?.codes, req.bugs);
    res.json(totals);
  }));

  r.post('/orders', requireSession, wrap(async (req, res) => {
    const b = req.body ?? {};
    const name = String(b.name ?? '').trim();
    const email = String(b.email ?? '');
    const postcode = String(b.postcode ?? '').trim();
    const errors = {};
    if (!name) errors.fn = 'Please enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.em = 'Please enter a valid email.';
    if (!/^\d{4}-\d{3}$/.test(postcode)) errors.pc = 'Use the format 1234-567.';
    if (Object.keys(errors).length) return res.status(422).json({ errors });

    const { lines, total } = await price(b.items, b.codes, req.bugs);
    if (!lines.length) return res.status(422).json({ message: 'Your cart is empty.' });
    if (!req.bugs) {
      // Stock is only enforced when the planted bugs are off
      const bad = lines.find((l) => l.q < 1 || l.q > l.p.s);
      if (bad) return res.status(422).json({ message: `Only ${bad.p.s} of ${bad.p.n} available.` });
    }

    const number = await nextSequence(db, 'orders', 10482);
    const orderNumber = `PP-${number}`;
    await db.collection('orders').insertOne({
      sessionId: req.sessionId,
      orderNumber,
      name,
      email,
      postcode,
      payment: String(b.payment ?? ''),
      items: lines.map((l) => ({ id: l.p.id, name: l.p.n, price: l.p.p, q: l.q })),
      total,
      createdAt: new Date(),
    });
    res.status(201).json({ orderNumber, total, name, postcode });
  }));

  return r;
}
