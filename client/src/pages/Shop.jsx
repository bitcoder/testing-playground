import { useEffect, useRef, useState } from 'react';
import css from './styles/shop.css?inline';
import Site from '../components/Site.jsx';
import DemoBar from '../components/DemoBar.jsx';
import ChangeInput from '../components/ChangeInput.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';
import { eur } from '../util.js';

const ART = { f: '<rect x="80" y="20" width="40" height="80" rx="10" fill="C"/><rect x="88" y="10" width="24" height="14" rx="3" fill="#333"/>', b: '<path d="M55 85a45 45 0 0 1 90 0z" fill="C"/><rect x="50" y="80" width="100" height="14" rx="5" fill="#1d3b33"/><circle cx="100" cy="36" r="9" fill="#e9c46a"/>', t: '<path d="M40 100L100 25l60 75z" fill="C"/><path d="M85 100l15-30 15 30z" fill="#7a5c13"/>', l: '<rect x="78" y="35" width="44" height="60" rx="8" fill="C"/><circle cx="100" cy="65" r="13" fill="#fff3b0"/><path d="M85 35a15 15 0 0 1 30 0" stroke="#333" stroke-width="4" fill="none"/>', m: '<rect x="70" y="40" width="50" height="55" rx="6" fill="C"/><path d="M120 52h10a10 10 0 0 1 0 22h-10" stroke="C" stroke-width="7" fill="none"/>', j: '<path d="M70 30h60l20 25-14 8v37H64V63l-14-8z" fill="C"/><path d="M100 30v70" stroke="#e9c46a" stroke-width="3"/>', s: '<rect x="60" y="70" width="80" height="25" rx="5" fill="C"/><path d="M80 60c0-12 10-14 10-26M100 60c0-12 10-14 10-26" stroke="#f4a261" stroke-width="5" fill="none"/>', k: '<path d="M85 20h30v55l25 15-10 15-45-20z" fill="C"/>' };
const Art = ({ x }) => <svg viewBox="0 0 200 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<rect width="200" height="120" fill="#eef0e8"/>${ART[x.sh].replaceAll('C', x.col)}` }} />;

export default function Shop() {
  const { bugs } = useBugs();
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [sort, setSort] = useState('');
  const [products, setProducts] = useState(null);
  const [cart, setCart] = useState([]); // { id, n, p, s, q }
  const [codes, setCodes] = useState([]);
  const [code, setCode] = useState(''), [cmsg, setCmsg] = useState('Try code PINE10 for 10% off.');
  const [totals, setTotals] = useState({ subtotal: 0, discountRate: 0, discount: 0, shipping: 0, total: 0 });
  const [dlg, setDlg] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', postcode: '', payment: 'Card on delivery' });
  const [errs, setErrs] = useState({});
  const [formMsg, setFormMsg] = useState('');
  const [placed, setPlaced] = useState(null);
  const nameRef = useRef();

  useEffect(() => {
    let stale = false;
    api(`/shop/products?${new URLSearchParams({ q, category: cat, sort })}`).then((r) => { if (!stale && r.ok) setProducts(r.data); });
    return () => { stale = true; };
  }, [q, cat, sort]);

  useEffect(() => {
    let stale = false;
    api('/shop/cart/price', { method: 'POST', body: { items: cart.map(({ id, q }) => ({ id, q })), codes } }).then((r) => { if (!stale && r.ok) setTotals(r.data); });
    return () => { stale = true; };
  }, [cart, codes]);

  useEffect(() => {
    if (!dlg) return;
    nameRef.current?.focus();
    const esc = (e) => e.key === 'Escape' && setDlg(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [dlg]);

  const add = (x) => {
    const l = cart.find((c) => c.id === x.id);
    if (!bugs && (!x.s || (l && l.q >= x.s))) return; // BUG: out-of-stock items can be added and stock is ignored
    setCart(l ? cart.map((c) => (c.id === x.id ? { ...c, q: c.q + 1 } : c)) : [...cart, { id: x.id, n: x.n, p: x.p, s: x.s, q: 1 }]);
  };
  const setQty = (id, raw) => setCart(cart.map((c) => {
    if (c.id !== id) return c;
    let n = parseInt(raw) || 0;
    if (!bugs) n = Math.min(Math.max(n, 1), c.s);
    return { ...c, q: n, rev: (c.rev || 0) + 1 };
  }));

  const apply = async () => {
    const r = await api('/shop/coupons/apply', { method: 'POST', body: { code, applied: codes } });
    if (r.data) { setCmsg(r.data.message); if (r.data.applied) setCodes(r.data.applied); }
  };

  const place = async (e) => {
    e.preventDefault();
    setFormMsg('');
    const r = await api('/shop/orders', { method: 'POST', body: { ...form, items: cart.map(({ id, q }) => ({ id, q })), codes } });
    if (r.status === 422) { setErrs(r.data.errors || {}); setFormMsg(r.data.message || ''); return; }
    if (!r.ok) return;
    setPlaced({ ...r.data, total: eur(r.data.total) });
    setCart([]); setCodes([]);
  };

  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <Site css={css} title="Pebble & Pine shop">
      <DemoBar note="Practice site. Fictional shop, nothing is charged." />
      <header><h1>Pebble &amp; Pine</h1><p>Gear for slow walks and long weekends</p></header>
      <div className="banner">Free shipping on orders of €50 and over</div>
      <main>
        <section aria-label="Products">
          <div className="tools">
            <input id="q" type="search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
            <select id="cat" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option><option>Camping</option><option>Clothing</option><option>Kitchen</option></select>
            <select id="sort" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="">Featured</option><option value="lo">Price, low to high</option><option value="hi">Price, high to low</option></select>
          </div>
          <div className="shelf" id="shelf">
            {products && !products.length && <p className="empty">No products match your search.</p>}
            {products?.map((x) => (
              <article className="p" key={x.id}>
                <Art x={x} /><h3>{x.n}</h3><span className="price">{eur(x.p)}</span><span className="stock">{x.s ? `${x.s} in stock` : 'Out of stock'}</span>
                <button className={x.s ? '' : 'off'} disabled={!x.s && !bugs} onClick={() => add(x)} aria-label={`Add ${x.n} to cart`}>{x.s ? 'Add to cart' : 'Sold out'}</button>
              </article>
            ))}
          </div>
        </section>
        <aside className="receipt" aria-label="Cart">
          <h2>Your cart</h2>
          <div id="lines">
            {cart.length ? cart.map((l) => (
              <div className="line" key={l.id}>
                <span>{l.n}</span>
                <ChangeInput type="number" {...(bugs ? {} : { min: 1, max: l.s })} key={`${l.id}:${l.q}:${l.rev || 0}`} defaultValue={l.q} aria-label={`Quantity of ${l.n}`} onCommit={(v) => setQty(l.id, v)} />
                <span className="amt">{eur(l.p * l.q)}</span>
                <button onClick={() => setCart(cart.filter((c) => c.id !== l.id))} aria-label={`Remove ${l.n}`}>×</button>
              </div>
            )) : <p className="msg">Your cart is empty.</p>}
          </div>
          <div className="row"><span>Subtotal</span><span id="sub">{eur(totals.subtotal)}</span></div>
          <div className="row" id="discRow" hidden={!totals.discountRate}><span>Discount</span><span id="disc">−{eur(totals.discount)}</span></div>
          <div className="row"><span>Shipping</span><span id="ship">{totals.shipping ? eur(totals.shipping) : 'Free'}</span></div>
          <div className="row tot"><span>Total</span><span id="tot">{eur(totals.total)}</span></div>
          <div className="coupon"><input id="code" placeholder="Coupon code" aria-label="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} /><button id="apply" onClick={apply}>Apply</button></div>
          <div className="msg" id="cmsg">{cmsg}</div>
          <button className="co" id="checkout" disabled={!cart.length} onClick={() => { setPlaced(null); setErrs({}); setFormMsg(''); setDlg(true); }}>Go to checkout</button>
        </aside>
      </main>
      <div className="dlg" id="dlg" hidden={!dlg} role="dialog" aria-modal="true" aria-labelledby="dlgT"><div className="box" id="box">
        {placed ? (
          <>
            <h2>Order placed</h2>
            {/* BUG: with planted bugs on, the name is inserted as raw HTML */}
            <p>Thanks, {bugs ? <span dangerouslySetInnerHTML={{ __html: placed.name }} /> : placed.name}. Your order {placed.orderNumber} for <b>{placed.total}</b> is on its way to {placed.postcode}.</p>
            <p className="msg">Practice site: no order was really made.</p>
            <div className="acts"><button className="pri" onClick={() => location.reload()}>Start again</button></div>
          </>
        ) : (
          <>
            <h2 id="dlgT">Checkout</h2>
            <form id="form" noValidate onSubmit={place}>
              <label htmlFor="fn">Full name</label><input id="fn" autoComplete="name" ref={nameRef} {...f('name')} /><div className="err" id="e-fn">{errs.fn}</div>
              <label htmlFor="em">Email</label><input id="em" type="email" autoComplete="email" {...f('email')} /><div className="err" id="e-em">{errs.em}</div>
              <label htmlFor="pc">Postcode (e.g. 3810-193)</label><input id="pc" autoComplete="postal-code" {...f('postcode')} /><div className="err" id="e-pc">{errs.pc}</div>
              <label htmlFor="pay">Payment</label><select id="pay" {...f('payment')}><option>Card on delivery</option><option>Bank transfer</option></select>
              {formMsg && <div className="err" role="alert">{formMsg}</div>}
              <div className="acts"><button className="pri" type="submit">Place order</button><button className="sec" type="button" id="cancel" onClick={() => setDlg(false)}>Back to cart</button></div>
            </form>
          </>
        )}
      </div></div>
    </Site>
  );
}
