import { useEffect, useMemo, useState } from 'react';
import css from './styles/booking.css?inline';
import Site from '../components/Site.jsx';
import DemoBar from '../components/DemoBar.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';
import { eur } from '../util.js';

const parse = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (d) => (typeof d === 'string' ? parse(d) : d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function Booking() {
  const { bugs } = useBugs();
  const today = useMemo(() => new Date(), []);
  const [v, setV] = useState(() => {
    const a = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
    return { checkIn: iso(a), checkOut: iso(new Date(a.getFullYear(), a.getMonth(), a.getDate() + 3)), guests: '2', room: 'double', breakfast: false, name: '', phone: '' };
  });
  const [rooms, setRooms] = useState([]);
  const [q, setQ] = useState(null);
  const [errs, setErrs] = useState({});
  const [conf, setConf] = useState(null);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  useEffect(() => { api('/booking/rooms').then((r) => r.ok && setRooms(r.data)); }, []);
  useEffect(() => {
    let stale = false;
    api('/booking/quote', { method: 'POST', body: { checkIn: v.checkIn, checkOut: v.checkOut, guests: +v.guests, room: v.room, breakfast: v.breakfast } })
      .then((r) => { if (!stale && r.ok) setQ(r.data); });
    return () => { stale = true; };
  }, [v.checkIn, v.checkOut, v.guests, v.room, v.breakfast]);

  const book = async () => {
    const r = await api('/booking/bookings', { method: 'POST', body: { checkIn: v.checkIn, checkOut: v.checkOut, guests: +v.guests, room: v.room, breakfast: v.breakfast, name: v.name, phone: v.phone } });
    if (r.status === 422) { setErrs(r.data.errors); setConf(null); } else if (r.ok) { setErrs({}); setConf(r.data); }
  };

  const dateErr = q?.dateError || (q?.empty ? errs.dt : '') || '';
  const guestErr = q?.guestError || '';
  const priced = q && !q.empty && !q.dateError;
  return (
    <Site css={css} title="Ria Lodge booking">
      <DemoBar note="Practice site. Fictional guesthouse, no booking is made." />
      <div className="hero">
        <svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b7285" /><stop offset="1" stopColor="#3fa9b5" /></linearGradient></defs>
          <rect width="1200" height="240" fill="url(#sky)" /><circle cx="1050" cy="70" r="36" fill="#ffd8a8" />
          <path d="M0 170 Q200 120 420 160 T850 150 T1200 140 V240 H0z" fill="#2b8a3e" opacity=".55" />
          <g transform="translate(760 92)"><rect x="0" y="40" width="190" height="78" fill="#f6f3ec" /><path d="M-14 44 L95 0 L204 44z" fill="#c2410c" /><rect x="80" y="74" width="30" height="44" fill="#12303a" /><g fill="#ffa94d"><rect x="22" y="62" width="34" height="24" /><rect x="134" y="62" width="34" height="24" /></g><rect x="0" y="112" width="190" height="8" fill="#9a8f7a" /></g>
          <path d="M0 205 Q300 190 600 205 T1200 200 V240 H0z" fill="#0a5866" />
          <g stroke="#9fe0e8" strokeWidth="3" opacity=".6"><path d="M120 222h60M420 218h80M900 224h70" /></g>
        </svg>
        <h1>Ria Lodge</h1><p>Six rooms by the lagoon</p>
      </div>
      <main>
        <section aria-labelledby="bk">
          <h2 id="bk">Book your stay</h2>
          <p className="hint">Stays of up to 14 nights. Friday and Saturday nights are charged at the weekend rate (+20%).</p>
          <div className="two">
            <div><label htmlFor="ci">Check-in</label><input id="ci" type="date" value={v.checkIn} min={bugs ? undefined : iso(today)} onChange={set('checkIn')} /></div>
            <div><label htmlFor="co">Check-out</label><input id="co" type="date" value={v.checkOut} min={bugs ? undefined : iso(today)} onChange={set('checkOut')} /></div>
          </div>
          <div className="err" id="e-dt">{dateErr}</div>
          <label htmlFor="gu">Guests</label><select id="gu" value={v.guests} onChange={set('guests')}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
          <div className="err" id="e-gu">{guestErr}</div>
          <label id="rl">Room</label>
          <div className="rooms" role="radiogroup" aria-labelledby="rl" id="rooms">
            {rooms.map((r) => (
              <label className="room" key={r.id}><input type="radio" name="room" value={r.id} checked={v.room === r.id} onChange={set('room')} /><span><b>{r.n}</b><small>{r.d}</small></span><span className="r">€{r.p} / night</span></label>
            ))}
          </div>
          <label className="chk" style={{ marginTop: 14 }}><input type="checkbox" id="bf" checked={v.breakfast} onChange={set('breakfast')} /> Add breakfast (€8 per guest per night)</label>
          <div className="two" style={{ marginTop: 6 }}>
            <div><label htmlFor="nm">Name</label><input id="nm" autoComplete="name" value={v.name} onChange={set('name')} /><div className="err" id="e-nm">{errs.nm}</div></div>
            <div><label htmlFor="ph">Phone</label><input id="ph" type="tel" autoComplete="tel" placeholder="+351 912 345 678" value={v.phone} onChange={set('phone')} /><div className="err" id="e-ph">{errs.ph}</div></div>
          </div>
        </section>
        <aside className="ledger" aria-label="Price breakdown">
          <h2>Your stay</h2>
          <div id="led">
            {!q || q.empty ? <p className="empty">Choose your dates to see the price.</p>
              : q.dateError ? <p className="empty">Fix the dates to see the price.</p>
              : (
                <>
                  <p><b>{q.room.n}</b>, {q.guests} guest{q.guests > 1 ? 's' : ''}, {q.nights} night{q.nights === 1 ? '' : 's'}</p>
                  {q.rows.map((r) => <div className="night" key={r.date}><span className={r.weekend ? 'we' : ''}>{fmt(r.date)}{r.weekend ? ' · weekend' : ''}</span><span>{eur(r.price)}</span></div>)}
                  {q.withBreakfast && <div className="night"><span>Breakfast</span><span>{eur(q.breakfast)}</span></div>}
                </>
              )}
          </div>
          <div className="tot"><span>Total</span><span id="tot">{eur(priced ? q.sum : 0)}</span></div>
          <button className="pri" id="book" onClick={book}>Confirm booking</button>
          <div id="conf">{conf && <div className="conf" role="status"><b>Booking confirmed</b><br />Reference {conf.reference}<br />{fmt(conf.checkIn)} to {fmt(conf.checkOut)}, {conf.room.n}, total {eur(conf.total)}.<br /><span className="hint">Practice site: no booking was really made.</span></div>}</div>
        </aside>
      </main>
    </Site>
  );
}
