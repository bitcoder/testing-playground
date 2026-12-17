import { useCallback, useEffect, useRef, useState } from 'react';
import css from './styles/tasks.css?inline';
import Site from '../components/Site.jsx';
import DemoBar from '../components/DemoBar.jsx';
import { useBugs } from '../bugs.jsx';
import { api } from '../api.js';

const PRIORITY = { 1: 'High', 2: 'Medium', 3: 'Low' };
const parseDmy = (s) => { if (!s) return null; const [d, m, y] = s.split('/').map(Number); return new Date(y, m - 1, d); };

export default function Tasks() {
  const { bugs } = useBugs();
  const [q, setQ] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('new');
  const [tasks, setTasks] = useState(null), [left, setLeft] = useState(0);
  const [form, setForm] = useState({ t: '', d: '', p: '2' }), [err, setErr] = useState('');
  const [editing, setEditing] = useState(null);
  const [lastDel, setLastDel] = useState(null);
  const undoTimer = useRef();
  const titleRef = useRef(), editRef = useRef();
  const counterReady = useRef(false);

  // `withCounter` is false after a delete while planted bugs are on: the "left" counter then stays stale.
  const refresh = useCallback(async (withCounter = true) => {
    const r = await api(`/tasks?${new URLSearchParams({ q, filter, sort })}`);
    if (!r.ok) return;
    setTasks(r.data.tasks);
    if (withCounter || !counterReady.current) { setLeft(r.data.left); counterReady.current = true; }
  }, [q, filter, sort]);
  useEffect(() => { refresh(false); }, [refresh]);
  useEffect(() => { if (editing !== null) editRef.current?.focus(); }, [editing]);

  const add = async (e) => {
    e.preventDefault();
    const r = await api('/tasks', { method: 'POST', body: { t: form.t, due: form.d, p: +form.p } });
    if (!r.ok) return setErr(r.data?.message || '');
    setErr(''); setForm({ ...form, t: '', d: '' });
    await refresh(); titleRef.current?.focus();
  };
  const toggle = async (t) => { await api(`/tasks/${t.id}`, { method: 'PATCH', body: { done: !t.done } }); refresh(); };
  const commit = async (id) => {
    await api(`/tasks/${id}`, { method: 'PATCH', body: { t: editRef.current.value } });
    setEditing(null); refresh();
  };
  const del = async (t) => {
    const r = await api(`/tasks/${t.id}`, { method: 'DELETE' });
    if (!r.ok) return;
    setLastDel(r.data);
    await refresh(!bugs); // BUG: the counter is not refreshed after a delete
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setLastDel(null), 5000);
  };
  const undo = async () => {
    if (lastDel) await api('/tasks/restore', { method: 'POST', body: { task: lastDel } });
    setLastDel(null); refresh();
  };
  const clear = async () => { await api('/tasks/clear-completed', { method: 'POST' }); refresh(); };

  // BUG: with planted bugs on, "now" includes the time of day, so tasks due today show as overdue
  const n0 = new Date();
  const now = bugs ? n0 : new Date(n0.getFullYear(), n0.getMonth(), n0.getDate());

  return (
    <Site css={css} title="Tally tasks">
      <DemoBar note="Practice site. Tasks are stored in the database for this browser." />
      <div className="top"><div className="in">
        <h1>Tally</h1><p>Keep count of what's left</p>
        <form className="add" id="add" noValidate onSubmit={add}>
          <input id="t" placeholder="What needs doing?" aria-label="Task title" maxLength={100} ref={titleRef} value={form.t} onChange={(e) => setForm({ ...form, t: e.target.value })} />
          <input id="d" type="date" aria-label="Due date" value={form.d} onChange={(e) => setForm({ ...form, d: e.target.value })} />
          <select id="p" aria-label="Priority" value={form.p} onChange={(e) => setForm({ ...form, p: e.target.value })}><option value="2">Medium</option><option value="1">High</option><option value="3">Low</option></select>
          <button type="submit">Add task</button>
        </form>
        <div className="err" id="err" role="alert">{err}</div>
      </div></div>
      <div className="sheet">
        <div className="bar"><input id="q" type="search" placeholder="Search tasks" aria-label="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Filter">{['all', 'active', 'done'].map((f) => <button key={f} data-f={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          <select id="s" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">Newest first</option><option value="due">Due date</option><option value="pri">Priority</option></select></div>
        <ul id="list">
          {tasks && !tasks.length && <li className="empty" style={{ display: 'block' }}>{q || filter !== 'all' ? 'No tasks match.' : 'Nothing to do. Add your first task above.'}</li>}
          {tasks?.map((t) => {
            const d = parseDmy(t.due), over = d && !t.done && d < now;
            if (editing === t.id) {
              return <li key={t.id}><span /><input className="edit" id="ed" ref={editRef} defaultValue={t.t} aria-label="Edit task title" onKeyDown={(k) => { if (k.key === 'Enter') commit(t.id); if (k.key === 'Escape') setEditing(null); }} /><span className="ops"><button onClick={() => commit(t.id)}>Save</button></span></li>;
            }
            return (
              <li key={t.id} className={t.done ? 'done' : ''}>
                <input type="checkbox" checked={t.done} onChange={() => toggle(t)} aria-label={`Mark ${t.t} done`} />
                <div><div className="ti">{t.t}</div><div className="meta"><span className={`pr pr${t.p}`}>{PRIORITY[t.p]}</span>{t.due ? <span className={over ? 'over' : ''}>{over ? 'Overdue · ' : 'Due '}{t.due}</span> : <span>No due date</span>}</div></div>
                <span className="ops"><button onClick={() => setEditing(t.id)} aria-label={`Edit ${t.t}`}>Edit</button><button onClick={() => del(t)} aria-label={`Delete ${t.t}`}>Delete</button></span>
              </li>
            );
          })}
        </ul>
        <div className="foot"><span id="left">{left} task{left === 1 ? '' : 's'} left</span><button id="clear" onClick={clear}>Clear completed</button></div>
        <p className="hint" style={{ fontSize: 13, color: 'var(--mut)', margin: '10px 0 0' }}>The starting tasks are sample content.</p>
      </div>
      <div className="undo" id="undo" hidden={!lastDel} role="status"><span>Task deleted</span><button id="undoBtn" onClick={undo}>Undo</button></div>
    </Site>
  );
}
