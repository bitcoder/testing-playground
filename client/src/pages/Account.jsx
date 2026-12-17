import { useEffect, useState } from 'react';
import css from './styles/account.css?inline';
import Site from '../components/Site.jsx';
import DemoBar from '../components/DemoBar.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';

const SESSION_KEY = 'kestrel.session';
const store = {
  get: () => { try { return localStorage.getItem(SESSION_KEY); } catch { return null; } },
  set: (v) => { try { localStorage.setItem(SESSION_KEY, v); } catch { /* blocked */ } },
  clear: () => { try { localStorage.removeItem(SESSION_KEY); } catch { /* blocked */ } },
};

const Alert = ({ kind, children, role }) => <div className={`alert ${kind}`} role={role}>{children}</div>;
const Tabs = ({ tab, go }) => (
  <div className="tabs" role="tablist">
    <button role="tab" aria-selected={tab === 'login'} onClick={() => go('login')}>Log in</button>
    <button role="tab" aria-selected={tab === 'signup'} onClick={() => go('signup')}>Sign up</button>
  </div>
);

function Login({ go, note, prefill, onLoggedIn }) {
  const { bugs } = useBugs();
  const [email, setEmail] = useState(prefill || ''), [pw, setPw] = useState(''), [rem, setRem] = useState(false), [out, setOut] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const r = await api('/account/login', { method: 'POST', body: { email, password: pw } });
    if (!r.ok) return setOut(<Alert kind="bad" role="alert">{r.data?.message}</Alert>);
    // BUG: "Keep me signed in" is ignored while planted bugs are on
    if (!bugs && rem) store.set(r.data.token);
    onLoggedIn(r.data.user, r.data.token);
  };
  return (
    <>
      <Tabs tab="login" go={go} />
      <form id="f" noValidate onSubmit={submit}>
        <label htmlFor="le">Email</label><input id="le" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="lp">Password</label><input id="lp" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <label className="chk"><input type="checkbox" id="rem" checked={rem} onChange={(e) => setRem(e.target.checked)} /> Keep me signed in</label>
        <div id="out">{out || note}</div>
        <button className="pri" type="submit">Log in</button>
        <p className="hint">Accounts are locked after 5 failed attempts.</p>
      </form>
    </>
  );
}

function Signup({ go, onCreated }) {
  const [v, setV] = useState({ name: '', email: '', password: '', confirm: '', tos: false });
  const [errs, setErrs] = useState({});
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const strength = [v.password.length >= 8, /\d/.test(v.password), /[^\w]/.test(v.password), /[A-Z]/.test(v.password)].filter(Boolean).length;
  const submit = async (e) => {
    e.preventDefault();
    const r = await api('/account/signup', { method: 'POST', body: v });
    if (r.status === 422) return setErrs(r.data.errors);
    if (r.ok) onCreated(r.data.email);
  };
  return (
    <>
      <Tabs tab="signup" go={go} />
      <form id="f" noValidate onSubmit={submit}>
        <label htmlFor="sn">Display name</label><input id="sn" autoComplete="name" value={v.name} onChange={set('name')} /><div className="err" id="e-sn">{errs.sn}</div>
        <label htmlFor="se">Email</label><input id="se" type="email" autoComplete="email" value={v.email} onChange={set('email')} /><div className="err" id="e-se">{errs.se}</div>
        <label htmlFor="sp">Password</label><input id="sp" type="password" autoComplete="new-password" aria-describedby="ph" value={v.password} onChange={set('password')} /><div className="meter"><i id="m" style={{ width: strength * 25 + '%' }} /></div><p className="hint" id="ph">At least 8 characters, with a number and a symbol.</p><div className="err" id="e-sp">{errs.sp}</div>
        <label htmlFor="sc">Confirm password</label><input id="sc" type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} /><div className="err" id="e-sc">{errs.sc}</div>
        <label className="chk"><input type="checkbox" id="tos" checked={v.tos} onChange={set('tos')} /> I accept the terms of service</label><div className="err" id="e-tos">{errs.tos}</div>
        <button className="pri" type="submit">Create account</button>
      </form>
    </>
  );
}

function Profile({ user, token, onUser, onLogout }) {
  const { bugs } = useBugs();
  const [name, setName] = useState(user.name), [bio, setBio] = useState(user.bio), [out, setOut] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    const r = await api('/account/me', { method: 'PUT', token, body: { name, bio } });
    if (r.ok) { onUser(r.data.user); setName(r.data.user.name); setOut(<Alert kind="good" role="status">Profile saved.</Alert>); }
    else setOut(<Alert kind="bad">{r.data?.message}</Alert>);
  };
  const logout = async () => { await api('/account/logout', { method: 'POST', token }); onLogout(); };
  return (
    <div className="prof">
      {/* BUG: with planted bugs on, the display name is inserted as raw HTML */}
      <h2>Welcome back, {bugs ? <span dangerouslySetInnerHTML={{ __html: user.name }} /> : user.name}</h2><p className="hint">{user.email}</p>
      <form id="pf" noValidate onSubmit={save}>
        <label htmlFor="pn">Display name</label><input id="pn" value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="pb">Short bio (max 80 characters)</label><input id="pb" maxLength={80} value={bio} onChange={(e) => setBio(e.target.value)} />
        <div id="out">{out}</div>
        <div className="acts"><button className="pri" type="submit">Save changes</button></div>
      </form>
      <div className="acts"><button className="sec" id="lo" onClick={logout}>Log out</button></div>
    </div>
  );
}

export default function Account() {
  const { bugs } = useBugs();
  const [view, setView] = useState('login'); // login | signup | profile
  const [note, setNote] = useState(null), [prefill, setPrefill] = useState('');
  const [auth, setAuth] = useState(null); // { user, token }
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // BUG: sessions are never restored while planted bugs are on
    const token = !bugs && store.get();
    if (!token) return setReady(true);
    api('/account/me', { token }).then((r) => {
      if (r.ok) { setAuth({ user: r.data.user, token }); setView('profile'); } else store.clear();
      setReady(true);
    });
  }, [bugs]);

  const go = (tab) => { setNote(null); setPrefill(''); setView(tab); };
  const loggedOut = () => { setAuth(null); store.clear(); setNote(<Alert kind="good">You have been logged out.</Alert>); setView('login'); };

  return (
    <Site css={css} title="Kestrel Cloud account">
      <DemoBar note="Practice site. Fictional service, no real data is collected." />
      <div className="stage"><div className="card">
        <div className="brand"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#3d348b" /><path d="M10 28l14-12 14 12-8-2-6 8-6-8z" fill="#f7b801" /><circle cx="24" cy="21" r="2" fill="#1b1740" /></svg><b>Kestrel Cloud</b></div>
        <div id="view">
          {ready && view === 'login' && <Login go={go} note={note} prefill={prefill} onLoggedIn={(user, token) => { setAuth({ user, token }); setView('profile'); }} />}
          {ready && view === 'signup' && <Signup go={go} onCreated={(email) => { setPrefill(email); setNote(<Alert kind="good" role="status">Account created. You can log in now.</Alert>); setView('login'); }} />}
          {ready && view === 'profile' && auth && <Profile user={auth.user} token={auth.token} onUser={(user) => setAuth({ ...auth, user })} onLogout={loggedOut} />}
        </div>
        <p className="small">Demo account: <b>demo@kestrel.test</b> / <b>Kestrel#2026</b></p>
      </div></div>
    </Site>
  );
}
