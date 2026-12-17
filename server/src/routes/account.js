import { Router } from 'express';
import { claimSeed } from '../db.js';
import { DEMO_USER } from '../seed.js';
import { checkPassword, hashPassword, newToken, requireSession, wrap } from '../lib/http.js';

const publicUser = (u) => ({ email: u.email, name: u.name, bio: u.bio });

export default function accountRoutes(db) {
  const r = Router();
  r.use(requireSession);
  const users = () => db.collection('users');
  const sessions = () => db.collection('authSessions');

  // Each tester gets their own copy of the demo account, created on first use.
  async function sessionUsers(sessionId) {
    if (await claimSeed(db, sessionId, 'account')) {
      await users().insertOne({
        sessionId, email: DEMO_USER.email, pw: hashPassword(DEMO_USER.password),
        name: DEMO_USER.name, bio: DEMO_USER.bio, locked: false, fails: 0,
      });
    }
    return users().find({ sessionId }).toArray();
  }

  // BUG: email matching is case-sensitive
  const same = (bugs) => (a, b) => (bugs ? a === b : a.toLowerCase() === b.toLowerCase());

  async function authed(req, res, next) {
    const token = (req.get('authorization') || '').replace(/^Bearer /, '');
    const s = token && (await sessions().findOne({ token, sessionId: req.sessionId }));
    const u = s && (await users().findOne({ _id: s.userId }));
    if (!u) return res.status(401).json({ message: 'Please log in.' });
    req.user = u;
    req.token = token;
    next();
  }

  r.post('/login', wrap(async (req, res) => {
    const em = String(req.body?.email ?? '').trim();
    const pw = String(req.body?.password ?? '');
    const bad = (status, message) => res.status(status).json({ message });
    if (!em || !pw) return bad(400, 'Enter your email and password.');

    const eq = same(req.bugs);
    const u = (await sessionUsers(req.sessionId)).find((x) => eq(x.email, em));
    // BUG: reveals whether an account exists
    if (!u) return bad(401, req.bugs ? 'No account found with that email address.' : 'Email or password is incorrect.');
    if (u.locked) return bad(423, 'This account is locked. Contact support to unlock it.');

    if (!checkPassword(pw, u.pw)) {
      // $inc keeps the count correct when attempts overlap
      const { fails } = await users().findOneAndUpdate({ _id: u._id }, { $inc: { fails: 1 } }, { returnDocument: 'after' });
      // BUG: locks after 3 attempts although the page promises 5
      const locked = fails >= (req.bugs ? 3 : 5);
      if (locked) await users().updateOne({ _id: u._id }, { $set: { locked: true } });
      if (locked) return bad(423, 'Too many attempts. This account is now locked.');
      return bad(401, req.bugs ? 'Incorrect password. Please try again.' : 'Email or password is incorrect.');
    }
    await users().updateOne({ _id: u._id }, { $set: { fails: 0 } });
    const token = newToken();
    await sessions().insertOne({ token, userId: u._id, sessionId: req.sessionId, createdAt: new Date() });
    res.json({ token, user: publicUser(u) });
  }));

  r.post('/signup', wrap(async (req, res) => {
    const n = String(req.body?.name ?? '').trim();
    const em = String(req.body?.email ?? '').trim();
    const pw = String(req.body?.password ?? '');
    const c = String(req.body?.confirm ?? '');
    const errors = {};
    const eq = same(req.bugs);
    const existing = await sessionUsers(req.sessionId);

    if (!n) errors.sn = 'Choose a display name.';
    // BUG: the email check accepts anything with an @ in it
    const emailRe = req.bugs ? /.+@.+/ : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRe.test(em)) errors.se = 'Enter a valid email address.';
    else if (existing.some((u) => eq(u.email, em))) errors.se = 'An account with this email already exists.';
    // BUG: 7-character passwords pass although the rule says 8
    if (pw.length < (req.bugs ? 7 : 8) || !/\d/.test(pw) || !/[^\w]/.test(pw)) errors.sp = 'Password does not meet the rules.';
    if (c !== pw) errors.sc = 'Passwords do not match.';
    if (!req.body?.tos) errors.tos = 'You need to accept the terms.';
    if (Object.keys(errors).length) return res.status(422).json({ errors });

    await users().insertOne({ sessionId: req.sessionId, email: em, pw: hashPassword(pw), name: n, bio: '', locked: false, fails: 0 });
    res.status(201).json({ email: em });
  }));

  r.get('/me', authed, (req, res) => res.json({ user: publicUser(req.user) }));

  r.put('/me', authed, wrap(async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) return res.status(422).json({ message: 'Display name cannot be empty.' });
    const bio = String(req.body?.bio ?? '');
    await users().updateOne({ _id: req.user._id }, { $set: { name, bio } });
    res.json({ user: publicUser({ ...req.user, name, bio }) });
  }));

  r.post('/logout', authed, wrap(async (req, res) => {
    await sessions().deleteOne({ token: req.token });
    res.status(204).end();
  }));

  return r;
}
