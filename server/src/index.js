import { connect, ensureIndexes } from './db.js';
import { seedReferenceData } from './seed.js';
import { createApp } from './app.js';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'testing_playground';
const port = Number(process.env.PORT) || 3001;

try {
  const { db } = await connect(uri, dbName);
  await ensureIndexes(db);
  await seedReferenceData(db);
  createApp(db).listen(port, () => console.log(`API ready on http://localhost:${port} (db: ${dbName})`));
} catch (e) {
  // Log only the host: the URI usually contains the database password.
  let host = 'the configured MONGODB_URI';
  try { host = new URL(uri).host; } catch { /* keep generic text */ }
  console.error(`Could not reach MongoDB at ${host}.\nStart one with "npm run db" (needs Docker) or set MONGODB_URI.\n`, e.message);
  process.exit(1);
}
