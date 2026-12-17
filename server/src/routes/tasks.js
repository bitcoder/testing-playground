import { Router } from 'express';
import { claimSeed } from '../db.js';
import { dmy, sampleTasks } from '../seed.js';
import { requireSession, strip, wrap } from '../lib/http.js';

const parseDmy = (s) => {
  if (!s) return null;
  const [d, m, y] = s.split('/').map(Number);
  return new Date(y, m - 1, d).getTime();
};

export default function taskRoutes(db) {
  const r = Router();
  r.use(requireSession);
  const tasks = () => db.collection('tasks');

  async function list(sessionId) {
    if (await claimSeed(db, sessionId, 'tasks')) {
      await tasks().insertMany(sampleTasks().map((t) => ({ ...t, sessionId })));
    }
    return tasks().find({ sessionId }).toArray();
  }

  r.get('/', wrap(async (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const filter = String(req.query.filter ?? 'all');
    const sort = String(req.query.sort ?? 'new');
    const all = await list(req.sessionId);

    // BUG: search only matches the start of a title
    let L = all.filter((t) => (filter === 'all' || (filter === 'done') === t.done) && (req.bugs ? t.t.toLowerCase().startsWith(q) : t.t.toLowerCase().includes(q)));
    if (sort === 'new') L.sort((a, b) => b.id - a.id);
    if (sort === 'due') {
      // BUG: due dates are compared as dd/mm/yyyy text, so 02/01 sorts before 15/12
      if (req.bugs) L.sort((a, b) => (a.due || '~').localeCompare(b.due || '~'));
      else L.sort((a, b) => (parseDmy(a.due) ?? Infinity) - (parseDmy(b.due) ?? Infinity) || 0);
    }
    if (sort === 'pri') L.sort((a, b) => a.p - b.p);
    res.json({ tasks: L.map(strip), left: all.filter((t) => !t.done).length });
  }));

  r.post('/', wrap(async (req, res) => {
    await list(req.sessionId); // make sure samples exist before the first new task
    const raw = String(req.body?.t ?? '').slice(0, 100);
    // BUG: a title made only of spaces counts as a title
    const title = req.bugs ? raw : raw.trim();
    if (title.length === 0) return res.status(422).json({ message: 'Give the task a title.' });
    const p = [1, 2, 3].includes(Number(req.body?.p)) ? Number(req.body.p) : 2;
    let due = '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(req.body?.due ?? ''));
    if (m) due = `${m[3]}/${m[2]}/${m[1]}`;
    const last = await tasks().find({ sessionId: req.sessionId }).sort({ id: -1 }).limit(1).next();
    const id = Math.max(Date.now(), (last?.id ?? 0) + 1);
    const task = { sessionId: req.sessionId, id, t: title, due, p, done: false };
    await tasks().insertOne(task);
    res.status(201).json(strip(task));
  }));

  r.patch('/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    const cur = await tasks().findOne({ sessionId: req.sessionId, id });
    if (!cur) return res.status(404).json({ message: 'Task not found.' });
    const set = {};
    if (typeof req.body?.done === 'boolean') set.done = req.body.done;
    if (typeof req.body?.t === 'string') {
      const v = req.body.t.slice(0, 100);
      // BUG: an edit can leave a task with an empty or untrimmed title
      if (req.bugs) set.t = v;
      else if (v.trim()) set.t = v.trim();
    }
    if (Object.keys(set).length) await tasks().updateOne({ _id: cur._id }, { $set: set });
    res.json(strip({ ...cur, ...set }));
  }));

  r.delete('/:id', wrap(async (req, res) => {
    const doc = await tasks().findOneAndDelete({ sessionId: req.sessionId, id: Number(req.params.id) });
    if (!doc) return res.status(404).json({ message: 'Task not found.' });
    res.json(strip(doc));
  }));

  r.post('/restore', wrap(async (req, res) => {
    const t = req.body?.task;
    if (!t || !Number.isFinite(Number(t.id))) return res.status(400).json({ message: 'Nothing to restore.' });
    const task = { id: Number(t.id), t: String(t.t ?? ''), due: String(t.due ?? ''), p: Number(t.p) || 2, done: !!t.done };
    await tasks().updateOne({ sessionId: req.sessionId, id: task.id }, { $setOnInsert: { ...task, sessionId: req.sessionId } }, { upsert: true });
    res.status(201).json(task);
  }));

  r.post('/clear-completed', wrap(async (req, res) => {
    const r2 = await tasks().deleteMany({ sessionId: req.sessionId, done: true });
    res.json({ removed: r2.deletedCount });
  }));

  return r;
}
