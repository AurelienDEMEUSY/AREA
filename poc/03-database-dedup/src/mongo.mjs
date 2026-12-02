// Équivalents MongoDB des tests (a) à (f). Modèle "relationnel" : une collection par table, références par id.
import { MongoClient } from 'mongodb';

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const errMsg = (e) => `${e.code ?? ''} ${e.message}`.trim().slice(0, 200);
const COLS = ['users', 'oauth_tokens', 'workflows', 'nodes', 'hook_events', 'executions', 'jobs'];

export async function openMongo(url) {
  const client = new MongoClient(url, { maxPoolSize: 100, directConnection: true });
  await client.connect();
  const db = client.db('poc');
  return { client, db, close: () => client.close() };
}

// Prêt = connecté ET primaire inscriptible (on initialise le replica set mono-nœud au premier contact).
export async function mongoProbe(url) {
  const c = new MongoClient(url, { directConnection: true, serverSelectionTimeoutMS: 500, connectTimeoutMS: 500 });
  try {
    await c.connect();
    const admin = c.db('admin');
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary) return true;
    if (!hello.setName) {
      try { await admin.command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] } }); } catch (e) { if (e.codeName !== 'AlreadyInitialized') throw e; }
    }
    throw new Error('not primary yet');
  } finally { await c.close(); }
}

export async function setupMongo({ db }) {
  await db.dropDatabase();
  for (const c of COLS) await db.createCollection(c);
  await db.collection('hook_events').createIndex({ dedup_key: 1 }, { unique: true });
  await db.collection('jobs').createIndex({ status: 1, _id: 1 });
}

export const mongoDedup = {
  insert_unique_index: ({ db }) => { const col = db.collection('hook_events'); return async (k) => { try { await col.insertOne({ dedup_key: k }); return true; } catch (e) { if (e.code === 11000) return false; throw e; } }; },
  upsert_setOnInsert: ({ db }) => { const col = db.collection('hook_events'); return async (k) => (await col.updateOne({ dedup_key: k }, { $setOnInsert: { dedup_key: k } }, { upsert: true })).upsertedCount === 1; },
};

export async function mongoAtomicity({ client, db }) {
  const wf = (await db.collection('workflows').insertOne({ name: 'atom' })).insertedId;
  const attempt = async (key, fail) => {
    const s = client.startSession();
    try {
      await s.withTransaction(async () => {
        const ev = (await db.collection('hook_events').insertOne({ workflow_id: wf, dedup_key: key }, { session: s })).insertedId;
        await db.collection('executions').insertOne({ workflow_id: wf, event_id: ev, status: key }, { session: s });
        await db.collection('jobs').insertOne({ status: 'ready', payload: key }, { session: s });
        if (fail) throw new Error('boom');
      });
    } catch (e) { if (e.message !== 'boom') throw e; } finally { await s.endSession(); }
    return {
      events: await db.collection('hook_events').countDocuments({ dedup_key: key }),
      executions: await db.collection('executions').countDocuments({ status: key }),
      jobs: await db.collection('jobs').countDocuments({ payload: key }),
    };
  };
  const rolledBack = await attempt('atom-fail', true);
  const committed = await attempt('atom-ok', false);
  return { pass: Object.values(rolledBack).every((n) => n === 0) && Object.values(committed).every((n) => n === 1), rolledBack, committed };
}

// Pas de schéma à "ALTER" : on teste createCollection + createIndex dans une transaction puis une erreur.
export async function mongoDdl({ client, db }) {
  const s = client.startSession(); const steps = [];
  const step = async (name, fn) => { try { await fn(); steps.push({ op: name, ok: true }); } catch (e) { steps.push({ op: name, ok: false, error: errMsg(e) }); throw e; } };
  try {
    s.startTransaction();
    await step('createCollection ddl_probe', () => db.createCollection('ddl_probe', { session: s }));
    await step('createIndex {note:1}', () => db.collection('ddl_probe').createIndex({ note: 1 }, { session: s }));
    await step('insert _id:1', () => db.collection('ddl_probe').insertOne({ _id: 1 }, { session: s }));
    await step('insert _id:1 (doublon -> échec)', () => db.collection('ddl_probe').insertOne({ _id: 1 }, { session: s }));
    await s.commitTransaction();
  } catch { try { await s.abortTransaction(); } catch (e) { steps.push({ rollbackError: errMsg(e) }); } } finally { await s.endSession(); }
  const exists = (await db.listCollections({ name: 'ddl_probe' }).toArray()).length > 0;
  const idx = exists ? (await db.collection('ddl_probe').indexes()).map((i) => i.name) : [];
  if (exists) await db.collection('ddl_probe').drop();
  return { schemaRolledBack: !exists, tableExists: exists, indexes: idx, steps };
}

export async function mongoJson({ db }, { rows = 20000, distinct = 2000, queries = 1000, runs = 3 } = {}) {
  const col = db.collection('nodes');
  const docs = Array.from({ length: rows }, (_, j) => ({ workflow_id: 0, kind: 'trigger', config: { provider: 'github', trigger: { repo: `org/repo-${j % distinct}`, events: ['push'] }, retries: j % 5 } }));
  for (let i = 0; i < rows; i += 500) await col.insertMany(docs.slice(i, i + 500));
  await col.createIndex({ 'config.trigger.repo': 1 });
  const plan = await col.find({ 'config.trigger.repo': 'org/repo-42' }).explain('queryPlanner');
  const planText = JSON.stringify(plan.queryPlanner.winningPlan);
  const returned = (await col.find({ 'config.trigger.repo': 'org/repo-42' }, { projection: { _id: 1 } }).toArray()).length;
  const opsRuns = [];
  for (let r = 0; r < runs + 1; r++) {
    const t0 = performance.now();
    for (let k = 0; k < queries; k++) await col.find({ 'config.trigger.repo': `org/repo-${(k * 7) % distinct}` }, { projection: { _id: 1 } }).toArray();
    if (r > 0) opsRuns.push(queries / ((performance.now() - t0) / 1000));
  }
  return { dotted_path_index: { indexUsed: planText.includes('IXSCAN'), rowsReturned: returned, expectedRows: rows / distinct, plan: planText.slice(0, 600), opsPerSecRuns: opsRuns.map(Math.round), opsPerSecMedian: Math.round(median(opsRuns)) } };
}

// Pas de clés étrangères : on mesure ce que laisse un simple delete du user, puis la suppression manuelle en transaction.
export async function mongoCascade({ client, db }) {
  const build = async (email) => {
    const uid = (await db.collection('users').insertOne({ email })).insertedId;
    await db.collection('oauth_tokens').insertMany([0, 1].map((t) => ({ user_id: uid, provider: `p${t}`, enc_token: Buffer.from('ciphertext') })));
    const wfs = [];
    for (let w = 0; w < 3; w++) {
      const wf = (await db.collection('workflows').insertOne({ user_id: uid, name: `wf${w}` })).insertedId; wfs.push(wf);
      await db.collection('nodes').insertMany([0, 1, 2, 3].map(() => ({ workflow_id: wf, kind: 'action', config: { a: 1 } })));
      for (let e = 0; e < 2; e++) {
        const ev = (await db.collection('hook_events').insertOne({ workflow_id: wf, dedup_key: `${email}-${w}-${e}` })).insertedId;
        await db.collection('executions').insertOne({ workflow_id: wf, event_id: ev, status: 'done' });
      }
    }
    return { uid, wfs };
  };
  const counts = async ({ uid, wfs }) => ({
    users: await db.collection('users').countDocuments({ _id: uid }),
    oauth_tokens: await db.collection('oauth_tokens').countDocuments({ user_id: uid }),
    workflows: await db.collection('workflows').countDocuments({ user_id: uid }),
    nodes: await db.collection('nodes').countDocuments({ workflow_id: { $in: wfs } }),
    hook_events: await db.collection('hook_events').countDocuments({ workflow_id: { $in: wfs } }),
    executions: await db.collection('executions').countDocuments({ workflow_id: { $in: wfs } }),
  });
  const a = await build('del-native@poc');
  await db.collection('users').deleteOne({ _id: a.uid });
  const native = await counts(a);
  const b = await build('del-manual@poc'); const keep = await build('keep@poc');
  const before = await counts(keep);
  const s = client.startSession();
  try {
    await s.withTransaction(async () => {
      const wfs = (await db.collection('workflows').find({ user_id: b.uid }, { session: s }).toArray()).map((w) => w._id);
      for (const c of ['nodes', 'hook_events', 'executions']) await db.collection(c).deleteMany({ workflow_id: { $in: wfs } }, { session: s });
      for (const c of ['oauth_tokens', 'workflows']) await db.collection(c).deleteMany({ user_id: b.uid }, { session: s });
      await db.collection('users').deleteOne({ _id: b.uid }, { session: s });
    });
  } finally { await s.endSession(); }
  const manual = await counts(b);
  const intact = JSON.stringify(before) === JSON.stringify(await counts(keep));
  return {
    pass: false, nativeCascade: false,
    remainingAfterUserDeleteOnly: native,
    manualTransaction: { remaining: manual, otherUserIntact: intact, pass: Object.values(manual).every((n) => n === 0) && intact, queries: 7 },
  };
}

// Pas de SKIP LOCKED : équivalent idiomatique = findOneAndUpdate atomique (réclamation sans verrou tenu).
export async function mongoClaim({ db }, { jobs = 1000, workers = 10 } = {}) {
  const col = db.collection('jobs');
  await col.deleteMany({});
  await col.insertMany(Array.from({ length: jobs }, () => ({ status: 'ready', payload: 'x' })));
  const claimed = []; const errors = {};
  const t0 = performance.now();
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    for (;;) {
      try {
        const doc = await col.findOneAndUpdate({ status: 'ready' }, { $set: { status: 'done', worker: w } }, { sort: { _id: 1 } });
        if (!doc) return; claimed.push(String(doc._id));
      } catch (e) { errors[errMsg(e)] = (errors[errMsg(e)] ?? 0) + 1; }
    }
  }));
  const unique = new Set(claimed).size;
  return {
    supported: false, note: 'pas de SKIP LOCKED ; findOneAndUpdate atomique utilisé à la place',
    workers: { workers, jobs, claimed: claimed.length, unique, ms: Math.round(performance.now() - t0), errors },
    pass: unique === jobs && claimed.length === jobs,
  };
}
