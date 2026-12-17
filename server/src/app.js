import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SESSION_COLLECTIONS } from './db.js';
import { context, requireSession, wrap } from './lib/http.js';
import shop from './routes/shop.js';
import account from './routes/account.js';
import booking from './routes/booking.js';
import tasks from './routes/tasks.js';
import quote from './routes/quote.js';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', context);

  app.get('/api/health', wrap(async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ ok: true });
  }));

  // Wipes everything this tester created (accounts, lockouts, tasks, orders...).
  app.post('/api/reset', requireSession, wrap(async (req, res) => {
    await Promise.all(SESSION_COLLECTIONS.map((c) => db.collection(c).deleteMany(c === 'meta' ? { _id: req.sessionId } : { sessionId: req.sessionId })));
    res.status(204).end();
  }));

  app.use('/api/shop', shop(db));
  app.use('/api/account', account(db));
  app.use('/api/booking', booking(db));
  app.use('/api/tasks', tasks(db));
  app.use('/api/quote', quote(db));
  app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

  // In production the built React app is served from here as well.
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.type === 'entity.parse.failed' ? 400 : 500).json({ message: err.type === 'entity.parse.failed' ? 'Invalid JSON.' : 'Something went wrong on the server.' });
  });
  return app;
}
