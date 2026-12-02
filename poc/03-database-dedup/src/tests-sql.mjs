// Tests (b) à (f) pour les SGBD SQL, écrits une seule fois et paramétrés par le dialecte.
// Ids gardés tels que renvoyés par le driver : les INT8 de CockroachDB (unique_rowid) dépassent 2^53.
const ins = async (db, d, sql, params) =>
  d.insertReturningId ? (await db.q(d.insertReturningId(sql), params)).rows[0].id : (await db.q(sql, params)).insertId;
const count = async (db, sql, params = []) => Number(Object.values((await db.q(sql, params)).rows[0])[0]);
const errMsg = (e) => `${e.code ?? ''} ${e.message}`.trim().slice(0, 200);

export async function setupSchema(db, d) { for (const s of [...d.drop, ...d.schema]) await db.q(s); }

async function userWithWorkflow(db, d, email) {
  const uid = await ins(db, d, 'INSERT INTO users(email) VALUES (?)', [email]);
  const wf = await ins(db, d, 'INSERT INTO workflows(user_id, name) VALUES (?, ?)', [uid, 'wf']);
  return { uid, wf };
}

// (b) marquer l'événement + créer l'exécution + enfiler le job, erreur levée avant COMMIT.
export async function atomicity(db, d) {
  const { wf } = await userWithWorkflow(db, d, 'atom@poc');
  const attempt = async (key, fail) => {
    const c = await db.conn();
    try {
      await c.q(d.begin);
      const ev = await ins(c, d, 'INSERT INTO hook_events(workflow_id, dedup_key) VALUES (?, ?)', [wf, key]);
      await c.q('INSERT INTO executions(workflow_id, event_id, status) VALUES (?, ?, ?)', [wf, ev, key]);
      await c.q('INSERT INTO jobs(status, payload) VALUES (?, ?)', ['ready', key]);
      if (fail) throw new Error('boom');
      await c.q('COMMIT');
    } catch (e) { await c.q('ROLLBACK'); if (e.message !== 'boom') throw e; } finally { c.release(); }
    return {
      events: await count(db, 'SELECT COUNT(*) AS n FROM hook_events WHERE dedup_key = ?', [key]),
      executions: await count(db, 'SELECT COUNT(*) AS n FROM executions WHERE status = ?', [key]),
      jobs: await count(db, 'SELECT COUNT(*) AS n FROM jobs WHERE payload = ?', [key]),
    };
  };
  const rolledBack = await attempt('atom-fail', true);
  const committed = await attempt('atom-ok', false);
  const pass = Object.values(rolledBack).every((n) => n === 0) && Object.values(committed).every((n) => n === 1);
  return { pass, rolledBack, committed };
}

// (c) migration dans une transaction : CREATE, ALTER, puis instruction en échec -> ROLLBACK.
export async function ddlTx(db, d) {
  const c = await db.conn();
  const steps = [];
  try {
    for (const sql of d.ddlPre ?? []) await c.q(sql);
    await c.q(d.begin);
    for (const sql of d.ddlProbe) {
      try { await c.q(sql); steps.push({ sql, ok: true }); } catch (e) { steps.push({ sql, ok: false, error: errMsg(e) }); throw e; }
    }
    await c.q('COMMIT');
  } catch { try { await c.q('ROLLBACK'); } catch (e) { steps.push({ rollbackError: errMsg(e) }); } } finally { c.release(); }
  const ok = async (sql) => { try { await db.q(sql); return true; } catch { return false; } };
  const tableExists = await ok('SELECT id FROM ddl_probe');
  const columnExists = await ok('SELECT note FROM ddl_probe');
  await db.q('DROP TABLE IF EXISTS ddl_probe');
  return { schemaRolledBack: !tableExists && !columnExists, tableExists, columnExists, steps };
}

// (d) filtre sur une clé JSON imbriquée avec index ; EXPLAIN doit citer l'index.
export async function jsonTest(db, d, { rows = 20000, distinct = 2000, queries = 1000, runs = 3 } = {}) {
  const { wf } = await userWithWorkflow(db, d, 'json@poc');
  for (let i = 0; i < rows; i += 500) {
    const vals = []; const params = [];
    for (let j = i; j < Math.min(rows, i + 500); j++) {
      vals.push('(?, ?, ?)');
      params.push(wf, 'trigger', JSON.stringify({ provider: 'github', trigger: { repo: `org/repo-${j % distinct}`, events: ['push'] }, retries: j % 5 }));
    }
    await db.q(`INSERT INTO nodes(workflow_id, kind, config) VALUES ${vals.join(', ')}`, params);
  }
  for (const s of d.json.index) await db.q(s);
  const out = {};
  for (const [name, { sql, param }] of Object.entries(d.json.queries)) {
    const plan = (await db.q(d.json.explain(sql, param('org/repo-42')))).rows;
    const planText = JSON.stringify(plan);
    const returned = (await db.q(sql, [param('org/repo-42')])).rows.length;
    const opsRuns = [];
    for (let r = 0; r < runs + 1; r++) { // run 0 = échauffement
      const t0 = performance.now();
      for (let k = 0; k < queries; k++) await db.q(sql, [param(`org/repo-${(k * 7) % distinct}`)]);
      if (r > 0) opsRuns.push(queries / ((performance.now() - t0) / 1000));
    }
    out[name] = { indexUsed: /nodes_(cfg|repo)_idx/.test(planText), rowsReturned: returned, expectedRows: rows / distinct, plan: planText.slice(0, 600), opsPerSecRuns: opsRuns.map(Math.round), opsPerSecMedian: Math.round(median(opsRuns)) };
  }
  return out;
}

// (e) suppression de compte : ON DELETE CASCADE sur toute la grappe, l'autre compte reste intact.
export async function cascade(db, d, label = 'default') {
  const build = async (email) => {
    const uid = await ins(db, d, 'INSERT INTO users(email) VALUES (?)', [email]);
    for (let t = 0; t < 2; t++) await db.q('INSERT INTO oauth_tokens(user_id, provider, enc_token) VALUES (?, ?, ?)', [uid, `p${t}`, Buffer.from('ciphertext')]);
    const wfs = [];
    for (let w = 0; w < 3; w++) {
      const wf = await ins(db, d, 'INSERT INTO workflows(user_id, name) VALUES (?, ?)', [uid, `wf${w}`]); wfs.push(wf);
      for (let n = 0; n < 4; n++) await db.q('INSERT INTO nodes(workflow_id, kind, config) VALUES (?, ?, ?)', [wf, 'action', '{"a":1}']);
      for (let e = 0; e < 2; e++) {
        const ev = await ins(db, d, 'INSERT INTO hook_events(workflow_id, dedup_key) VALUES (?, ?)', [wf, `${email}-${w}-${e}`]);
        await db.q('INSERT INTO executions(workflow_id, event_id, status) VALUES (?, ?, ?)', [wf, ev, 'done']);
      }
    }
    return { uid, wfs };
  };
  const counts = async ({ uid, wfs }) => {
    const inWf = wfs.join(',');
    return {
      users: await count(db, 'SELECT COUNT(*) AS n FROM users WHERE id = ?', [uid]),
      oauth_tokens: await count(db, 'SELECT COUNT(*) AS n FROM oauth_tokens WHERE user_id = ?', [uid]),
      workflows: await count(db, 'SELECT COUNT(*) AS n FROM workflows WHERE user_id = ?', [uid]),
      nodes: await count(db, `SELECT COUNT(*) AS n FROM nodes WHERE workflow_id IN (${inWf})`),
      hook_events: await count(db, `SELECT COUNT(*) AS n FROM hook_events WHERE workflow_id IN (${inWf})`),
      executions: await count(db, `SELECT COUNT(*) AS n FROM executions WHERE workflow_id IN (${inWf})`),
    };
  };
  const a = await build(`del-${label}@poc`); const b = await build(`keep-${label}@poc`);
  const before = await counts(b);
  await db.q('DELETE FROM users WHERE id = ?', [a.uid]);
  const remaining = await counts(a); const other = await counts(b);
  const pass = Object.values(remaining).every((n) => n === 0) && JSON.stringify(before) === JSON.stringify(other);
  return { pass, remainingForDeletedUser: remaining, otherUserIntact: JSON.stringify(before) === JSON.stringify(other) };
}

export async function seedJobs(db, d, n) {
  await db.q(d.truncate('jobs'));
  for (let i = 0; i < n; i += 500) {
    const k = Math.min(n, i + 500) - i;
    await db.q(`INSERT INTO jobs(status, payload) VALUES ${Array(k).fill("('ready', 'x')").join(', ')}`);
  }
}

// (f) SKIP LOCKED : 2 transactions concurrentes réclament des lignes distinctes sans attendre, puis 10 workers vident 1000 jobs.
export async function skipLocked(db, d, { jobs = 1000, workers = 10 } = {}) {
  await seedJobs(db, d, jobs);
  const res = {};
  const a = await db.conn(); const b = await db.conn();
  try {
    await a.q(d.begin); await b.q(d.begin);
    const ra = (await a.q(d.skipLocked)).rows[0]?.id;
    const t0 = performance.now();
    const pb = b.q(d.skipLocked);
    const rb = await Promise.race([pb, new Promise((_, rej) => setTimeout(() => rej(new Error('blocked > 5 s')), 5000))]).then((r) => r.rows[0]?.id);
    res.twoWorkers = { idA: String(ra), idB: String(rb), distinct: ra !== undefined && rb !== undefined && String(ra) !== String(rb), waitMs: Math.round(performance.now() - t0) };
  } catch (e) { res.twoWorkers = { error: errMsg(e) }; } finally {
    for (const c of [a, b]) { try { await c.q('ROLLBACK'); } catch {} c.release(); }
  }
  if (res.twoWorkers.error) return { supported: false, ...res };
  const claimed = []; const errors = {};
  const t0 = performance.now();
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    for (;;) {
      const c = await db.conn();
      try {
        await c.q(d.begin);
        const id = (await c.q(d.skipLocked)).rows[0]?.id;
        if (id === undefined) { await c.q('COMMIT'); return; }
        await c.q("UPDATE jobs SET status = 'done', worker = ? WHERE id = ?", [w, id]);
        await c.q('COMMIT'); claimed.push(String(id));
      } catch (e) { try { await c.q('ROLLBACK'); } catch {} errors[errMsg(e)] = (errors[errMsg(e)] ?? 0) + 1; if (Object.values(errors).reduce((x, y) => x + y) > 1000) return; } finally { c.release(); }
    }
  }));
  res.workers = { workers, jobs, claimed: claimed.length, unique: new Set(claimed).size, ms: Math.round(performance.now() - t0), errors };
  return { supported: true, pass: res.twoWorkers.distinct && res.workers.unique === jobs && res.workers.claimed === jobs, ...res };
}

export const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export { count, errMsg };
