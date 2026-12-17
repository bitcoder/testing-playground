import { Router } from 'express';
import { requireSession, strip, wrap } from '../lib/http.js';

const DAY = 864e5;
const parseDay = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ''));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export default function bookingRoutes(db) {
  const r = Router();
  const roomOut = (room, bugs) => ({ id: room.id, n: room.n, d: room.d, p: room.p, max: bugs && room.bugMax ? room.bugMax : room.max });

  r.get('/rooms', wrap(async (req, res) => {
    const rooms = await db.collection('rooms').find().toArray();
    res.json(rooms.map((x) => roomOut(x, req.bugs)));
  }));

  async function quote(body, bugs) {
    const room = await db.collection('rooms').findOne({ id: body?.room });
    const guests = Math.trunc(Number(body?.guests));
    const ci = parseDay(body?.checkIn);
    const co = parseDay(body?.checkOut);
    if (!room || !(guests >= 1)) return { invalid: true };
    const out = roomOut(room, bugs);
    if (ci === null || co === null) return { empty: true, room: out };

    const nights = Math.round((co - ci) / DAY);
    const t = new Date();
    const today = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
    // BUG: none of the date rules are enforced
    const dateError = bugs ? '' : ci < today ? 'Check-in cannot be in the past.' : nights < 1 ? 'Check-out must be after check-in.' : nights > 14 ? 'Stays are limited to 14 nights.' : '';
    const guestError = guests > out.max ? `The ${room.n.toLowerCase()} sleeps up to ${out.max}.` : '';
    if (dateError) return { room: out, guests, nights, dateError, guestError, rows: [], breakfast: 0, sum: 0 };

    let sum = 0;
    const rows = [];
    for (let i = 0; i < Math.max(nights, 0); i++) {
      const day = ci + i * DAY;
      const dow = new Date(day).getUTCDay();
      // BUG: weekend rate is applied to Saturday and Sunday instead of Friday and Saturday
      const weekend = bugs ? dow === 6 || dow === 0 : dow === 5 || dow === 6;
      const price = room.p * (weekend ? 1.2 : 1);
      sum += price;
      rows.push({ date: isoDay(day), weekend, price });
    }
    if (nights < 0) sum = room.p * nights;
    // BUG: breakfast is charged once per night instead of per guest per night
    const breakfast = body?.breakfast ? 8 * nights * (bugs ? 1 : guests) : 0;
    sum += breakfast;
    return { room: out, guests, nights, dateError: '', guestError, rows, breakfast, withBreakfast: !!body?.breakfast, sum };
  }

  r.post('/quote', wrap(async (req, res) => {
    const q = await quote(req.body, req.bugs);
    if (q.invalid) return res.status(400).json({ message: 'Unknown room or guest count.' });
    res.json(q);
  }));

  r.post('/bookings', requireSession, wrap(async (req, res) => {
    const b = req.body ?? {};
    const q = await quote(b, req.bugs);
    if (q.invalid) return res.status(400).json({ message: 'Unknown room or guest count.' });
    const errors = {};
    if (q.empty) errors.dt = 'Choose your dates to see the price.';
    else if (q.dateError) errors.dt = q.dateError;
    if (q.guestError) errors.gu = q.guestError;
    if (!String(b.name ?? '').trim()) errors.nm = 'Please enter your name.';
    if (!/^\+?[\d\s]{9,15}$/.test(String(b.phone ?? '').trim())) errors.ph = 'Enter a phone number.';
    if (Object.keys(errors).length) return res.status(422).json({ errors });

    const reference = `RL-${Math.floor(Math.random() * 9e4) + 1e4}`;
    await db.collection('bookings').insertOne({
      sessionId: req.sessionId, reference, name: String(b.name).trim(), phone: String(b.phone).trim(),
      room: q.room.id, guests: q.guests, checkIn: b.checkIn, checkOut: b.checkOut, breakfast: q.withBreakfast, total: q.sum, createdAt: new Date(),
    });
    res.status(201).json({ reference, room: q.room, checkIn: b.checkIn, checkOut: b.checkOut, total: q.sum });
  }));

  return r;
}
