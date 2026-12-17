import { MongoClient } from 'mongodb';

// Collections holding per-tester data. Everything here is keyed by the
// X-Session-Id header so several people can use the same deployment at once.
export const SESSION_COLLECTIONS = ['users', 'authSessions', 'tasks', 'orders', 'bookings', 'quotes', 'meta'];

export async function connect(uri, dbName) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  return { client, db: client.db(dbName) };
}

export async function ensureIndexes(db) {
  await Promise.all([
    db.collection('products').createIndex({ id: 1 }, { unique: true }),
    db.collection('coupons').createIndex({ code: 1 }, { unique: true }),
    db.collection('rooms').createIndex({ id: 1 }, { unique: true }),
    db.collection('users').createIndex({ sessionId: 1 }),
    db.collection('authSessions').createIndex({ token: 1 }, { unique: true }),
    db.collection('tasks').createIndex({ sessionId: 1, id: 1 }, { unique: true }),
    db.collection('orders').createIndex({ sessionId: 1 }),
    db.collection('bookings').createIndex({ sessionId: 1 }),
    db.collection('quotes').createIndex({ sessionId: 1 }),
  ]);
}

// Atomically claims "first-time seeding" for a session, so concurrent requests
// cannot both insert the sample data.
export async function claimSeed(db, sessionId, key) {
  try {
    const r = await db
      .collection('meta')
      .updateOne({ _id: sessionId, [`seeded.${key}`]: { $ne: true } }, { $set: { [`seeded.${key}`]: true } }, { upsert: true });
    return r.upsertedCount + r.modifiedCount > 0;
  } catch (e) {
    if (e.code === 11000) return false;
    throw e;
  }
}

export async function nextSequence(db, name, start) {
  const r = await db
    .collection('counters')
    .findOneAndUpdate({ _id: name }, { $inc: { n: 1 } }, { upsert: true, returnDocument: 'after' });
  // The counter starts at 1 after the first increment; shift so the first value is `start`.
  return start + r.n - 1;
}
