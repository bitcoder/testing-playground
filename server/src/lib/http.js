import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SESSION_RE = /^[\w-]{8,64}$/;

// Every request carries the tester's anonymous session id and whether the
// planted bugs are switched on. Business rules branch on `req.bugs`.
export function context(req, res, next) {
  const sid = req.get('x-session-id');
  req.sessionId = SESSION_RE.test(sid || '') ? sid : null;
  req.bugs = req.get('x-planted-bugs') !== 'off';
  next();
}

export function requireSession(req, res, next) {
  if (!req.sessionId) return res.status(400).json({ message: 'Missing or invalid X-Session-Id header.' });
  next();
}

// Express 4 does not catch rejected promises from async handlers.
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const strip = (doc) => {
  if (!doc) return doc;
  const { _id, sessionId, ...rest } = doc;
  return rest;
};

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}

export function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const a = scryptSync(pw, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(a, Buffer.from(hash, 'hex'));
}

export const newToken = () => randomBytes(24).toString('hex');
