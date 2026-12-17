import { useEffect, useRef, useState } from 'react';
import css from './styles/quote.css?inline';
import Site from '../components/Site.jsx';
import DemoBar from '../components/DemoBar.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';
import { eur } from '../util.js';

const NAMES = ['Driver', 'Car', 'Cover', 'Quote'];
const BLANK = { age: '', lic: '', claims: '0', make: '', year: '', value: '', park: 'street', cover: 'comp', excess: '250', bd: false, cc: false };
const COVERS = [['tp', 'Third party', 'Damage to other people and property', 300], ['tpft', 'Third party, fire and theft', 'Adds fire and theft of your car', 380], ['comp', 'Comprehensive', 'Also covers damage to your own car', 520]];
const EXCESS = [['0', '€0'], ['250', '€250 (5% off)'], ['500', '€500 (10% off)']];

const Err = ({ id, errs }) => <div className="err" id={`e-${id}`}>{errs[id]}</div>;
const Nav = ({ back, next, onBack }) => <div className="nav">{back ? <button className="sec" type="button" id="back" onClick={onBack}>Back</button> : <span />}<button className="pri" type="submit">{next}</button></div>;

export default function Quote() {
  const { bugs } = useBugs();
  const [step, setStep] = useState(1);
  const [S, setS] = useState(BLANK);
  const [done, setDone] = useState({ 1: false, 2: false, 3: false });
  const [errs, setErrs] = useState({});
  const [result, setResult] = useState(null);
  const card = useRef();

  const show = (n) => { setErrs({}); setResult(null); setStep(n); };
  useEffect(() => { card.current?.querySelector('input,select')?.focus(); }, [step]);

  useEffect(() => {
    if (step !== 4) return;
    let stale = false;
    api('/quote/quotes', { method: 'POST', body: { answers: S } }).then((r) => { if (!stale) setResult(r.ok ? r.data : { error: r.data?.message || 'Could not get a quote.' }); });
    return () => { stale = true; };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (n, read) => async (e) => {
    e.preventDefault();
    const data = read(Object.fromEntries(new FormData(e.target)), e.target);
    const r = n === 3 ? { ok: true, data: { errors: {} } } : await api('/quote/validate', { method: 'POST', body: { step: n, data: n === 1 ? { age: data.age, lic: data.lic } : { make: data.make, year: data.year, value: data.value } } });
    const errors = r.data?.errors || {};
    setErrs(errors);
    if (Object.keys(errors).length || !r.ok) return;
    setS({ ...S, ...data });
    setDone({ ...done, [n]: true });
    show(n + 1);
  };

  const jump = (n) => {
    // BUG: the stepper lets you skip ahead to steps whose earlier answers are missing
    if (!bugs) { const first = [1, 2, 3].find((i) => !done[i]) || 4; if (n > first) return; }
    show(n);
  };

  const restart = () => { setS(BLANK); setDone({ 1: false, 2: false, 3: false }); show(1); };
  // BUG: going back to the car step forgets what you typed there
  const keep = (v) => (bugs ? '' : v);

  return (
    <Site css={css} title="Quill Insurance quote">
      <DemoBar note="Practice site. Fictional insurer, prices are invented." />
      <div className="top"><div className="in">
        <h1>Get a car insurance quote</h1><p>Three short steps, about two minutes</p>
        <ol className="steps" id="steps">{NAMES.map((n, i) => <li key={n}><button data-go={i + 1} aria-current={step === i + 1 ? 'step' : undefined} className={done[i + 1] ? 'ok' : ''} onClick={() => jump(i + 1)}><b>{i + 1}</b>{n}</button></li>)}</ol>
      </div></div>
      <div className="card" id="card" ref={card}>
        {step === 1 && (
          <form id="f" noValidate onSubmit={submit(1, (d) => ({ age: +d.age, lic: +d.lic, claims: d.claims }))}><h2>About the main driver</h2>
            <div className="two"><div><label htmlFor="age">Age</label><input id="age" name="age" type="number" inputMode="numeric" defaultValue={S.age} /><Err id="age" errs={errs} /></div>
              <div><label htmlFor="lic">Years holding a licence</label><input id="lic" name="lic" type="number" inputMode="numeric" defaultValue={S.lic} /><Err id="lic" errs={errs} /></div></div>
            <p className="hint">Drivers must be 18 to 85. Drivers aged 25 and over get our standard rate.</p>
            <label htmlFor="claims">Claims in the last 5 years</label><select id="claims" name="claims" defaultValue={S.claims}>{['0', '1', '2', '3+'].map((v) => <option key={v}>{v}</option>)}</select>
            <Nav next="Next: your car" />
          </form>
        )}
        {step === 2 && (
          <form id="f" noValidate onSubmit={submit(2, (d) => ({ make: d.make, year: +d.year, value: +d.value, park: d.park }))}><h2>About the car</h2>
            <label htmlFor="make">Make</label><select id="make" name="make" defaultValue={keep(S.make)}><option value="">Choose a make</option>{['Volvo', 'Renault', 'Peugeot', 'Toyota', 'Other'].map((m) => <option key={m}>{m}</option>)}</select><Err id="make" errs={errs} />
            <div className="two"><div><label htmlFor="year">Year made</label><input id="year" name="year" type="number" inputMode="numeric" defaultValue={keep(S.year)} /><Err id="year" errs={errs} /></div>
              <div><label htmlFor="value">Value (€)</label><input id="value" name="value" type="number" inputMode="numeric" defaultValue={keep(S.value)} /><Err id="value" errs={errs} /></div></div>
            <label htmlFor="park">Parked overnight</label><select id="park" name="park" defaultValue={bugs ? 'street' : S.park}><option value="street">On the street</option><option value="drive">Driveway</option><option value="garage">Locked garage</option></select>
            <Nav back next="Next: cover" onBack={() => show(1)} />
          </form>
        )}
        {step === 3 && (
          <form id="f" noValidate onSubmit={submit(3, (d, form) => ({ cover: d.cover, excess: d.excess, bd: form.bd.checked, cc: form.cc.checked }))}><h2>Choose your cover</h2>
            <div className="opts" role="radiogroup" aria-label="Cover level">{COVERS.map(([v, t, d, p]) => <label className="opt" key={v}><input type="radio" name="cover" value={v} defaultChecked={S.cover === v} /><span><b>{t}</b><small>{d}</small></span><span>from €{p}</span></label>)}</div>
            <label htmlFor="excess">Voluntary excess</label><select id="excess" name="excess" defaultValue={S.excess}>{EXCESS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <label className="opt" style={{ marginTop: 14 }}><input type="checkbox" id="bd" name="bd" defaultChecked={S.bd} /><span><b>Breakdown cover</b><small>Roadside help across Europe</small></span><span>€35</span></label>
            <label className="opt" style={{ marginTop: 10 }}><input type="checkbox" id="cc" name="cc" defaultChecked={S.cc} /><span><b>Courtesy car</b><small>While yours is repaired</small></span><span>€25</span></label>
            <Nav back next="See my quote" onBack={() => show(2)} />
          </form>
        )}
        {step === 4 && (!result ? <p className="hint">Working out your price…</p> : result.error ? (
          <><h2>We need a few more answers</h2><p className="hint">{result.error} Go back through the earlier steps first.</p><div className="nav"><button className="sec" type="button" id="back" onClick={() => show(1)}>Start at step 1</button></div></>
        ) : (
          <>
            <h2>Your quote</h2><p className="hint">Reference {result.reference}, valid for 30 days</p>
            <div className="price">{eur(result.annual)}</div><p>a year, or <b>{eur(result.monthly)}</b> a month. Pay monthly at no extra cost.</p>
            <span className="stamp">Quote, not a policy</span>
            <div className="br">{result.lines.map(([a, b]) => <div key={a}><span>{a}</span><span>{b}</span></div>)}</div>
            <div className="nav"><button className="sec" type="button" id="back" onClick={() => show(3)}>Change answers</button><button className="pri" type="button" id="again" onClick={restart}>Start a new quote</button></div>
          </>
        ))}
      </div>
    </Site>
  );
}
