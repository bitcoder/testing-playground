import { useState } from 'react';
import { Link } from 'react-router-dom';
import css from './styles/hub.css?inline';
import Site from '../components/Site.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';

const SITES = [
  { to: '/shop', bg: '#2f5d50', title: 'Pebble & Pine', kind: 'Online shop', go: 'Open shop →', items: ['Product search and filters', 'Cart quantities, coupons, shipping', 'Checkout form'],
    art: <svg viewBox="0 0 200 120"><rect x="40" y="40" width="120" height="70" rx="8" fill="#e9c46a" /><path d="M70 40v-12a30 30 0 0 1 60 0v12" stroke="#f4f1de" strokeWidth="8" fill="none" /><rect x="40" y="96" width="120" height="14" rx="4" fill="#c9a227" /></svg> },
  { to: '/account', bg: '#3d348b', title: 'Kestrel Cloud', kind: 'Sign-up, login and profile', go: 'Open portal →', items: ['Field validation and password rules', 'Error messages and lockout', 'Editing a profile'],
    art: <svg viewBox="0 0 200 120"><circle cx="100" cy="45" r="24" fill="#f7b801" /><rect x="58" y="76" width="84" height="38" rx="19" fill="#f7b801" /><rect x="130" y="70" width="40" height="34" rx="6" fill="#f18701" /><path d="M138 70v-8a12 12 0 0 1 24 0v8" stroke="#f18701" strokeWidth="6" fill="none" /></svg> },
  { to: '/booking', bg: '#0b7285', title: 'Ria Lodge', kind: 'Room booking', go: 'Open booking →', items: ['Date ranges and guest counts', 'Price per night and weekend rates', 'Booking confirmation'],
    art: <svg viewBox="0 0 200 120"><rect x="45" y="22" width="110" height="88" rx="8" fill="#fff" /><rect x="45" y="22" width="110" height="22" rx="8" fill="#ffa94d" /><g fill="#0b7285"><rect x="56" y="54" width="18" height="14" rx="3" /><rect x="80" y="54" width="18" height="14" rx="3" /><rect x="104" y="54" width="18" height="14" rx="3" fill="#ffa94d" /><rect x="128" y="54" width="18" height="14" rx="3" fill="#ffa94d" /><rect x="56" y="76" width="18" height="14" rx="3" /><rect x="80" y="76" width="18" height="14" rx="3" /></g></svg> },
  { to: '/tasks', bg: '#e85d04', title: 'Tally', kind: 'Task manager', go: 'Open tasks →', items: ['Create, edit, complete, delete', 'Search, filter and sort', 'Counters and saved state'],
    art: <svg viewBox="0 0 200 120"><g fill="#fff"><rect x="40" y="20" width="120" height="22" rx="5" /><rect x="40" y="49" width="120" height="22" rx="5" /><rect x="40" y="78" width="120" height="22" rx="5" /></g><path d="M48 31l5 5 9-10M48 60l5 5 9-10" stroke="#e85d04" strokeWidth="4" fill="none" /><g fill="#ffd8a8"><rect x="72" y="28" width="70" height="6" rx="3" /><rect x="72" y="57" width="50" height="6" rx="3" /><rect x="72" y="86" width="60" height="6" rx="3" /></g></svg> },
  { to: '/quote', bg: '#1d3557', title: 'Quill Insurance', kind: 'Multi-step quote wizard', go: 'Open quote →', items: ['Steps that depend on each other', 'Boundary values and pricing rules', 'Going back and forth'],
    art: <svg viewBox="0 0 200 120"><path d="M100 14l44 16v30c0 28-20 44-44 52-24-8-44-24-44-52V30z" fill="#a8dadc" /><path d="M82 62l12 12 24-26" stroke="#1d3557" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="170" cy="100" r="10" fill="#e63946" /></svg> },
];

export default function Hub() {
  const { bugs, setBugs } = useBugs();
  const [resetMsg, setResetMsg] = useState('');
  const reset = async () => {
    const r = await api('/reset', { method: 'POST' });
    setResetMsg(r.ok ? 'Done. Accounts, tasks, orders and bookings are back to their starting state.' : 'Could not reset: the server is not reachable.');
  };
  return (
    <Site css={css} title="Testing playground">
      <section className="band"><div className="wrap">
        <h1>Testing playground</h1>
        <p className="lede">Five small websites for testing practice, each built around a different kind of user flow. They all talk to a small API backed by MongoDB, and each one has a few bugs planted on purpose. Pick a site, set a time box and go find them.</p>
        <div className="grid">
          {SITES.map((s) => (
            <Link key={s.to} className="card" to={s.to}>
              <div className="art" style={{ background: s.bg }}>{s.art}</div>
              <div className="body"><h2>{s.title}</h2><span className="kind">{s.kind}</span><ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul><span className="go">{s.go}</span></div>
            </Link>
          ))}
        </div>
        <div className="mode"><label className="sw"><input type="checkbox" id="bugsw" role="switch" checked={bugs} onChange={(e) => setBugs(e.target.checked)} /><span className="track"><span className="knob" /></span><span><b id="swl">Planted bugs: {bugs ? 'on' : 'off'}</b><br /><small id="sws">{bugs ? 'Testers hunt for the defects planted in each site.' : 'Every site behaves correctly. Use this to show the reference version.'}</small></span></label></div>
        <div className="mode"><b>Demo data</b><br /><small>Accounts, tasks, orders and bookings are stored in the database for this browser only. Locked out of the demo account, or want a clean slate?</small><br /><button id="reset" type="button" onClick={reset} style={{ marginTop: 10, minHeight: 40, padding: '0 16px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', font: 'inherit', cursor: 'pointer' }}>Reset my demo data</button>{resetMsg && <p role="status" className="note" style={{ margin: '10px 0 0' }}>{resetMsg}</p>}</div>
        <p className="note">All brands, products and prices are made up. Nothing is charged or sent anywhere outside this app.</p>
      </div></section>
    </Site>
  );
}
