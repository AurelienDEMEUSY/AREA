// Mini workflow engine on pg-boss: what the AREA team would have to write and defend if pg-boss stays.
// A run = row in wf_runs; each step = one pg-boss job. A step's result, the run state and the enqueue of the
// next step(s) are committed in ONE transaction (pg-boss `db` option), so a step is never recorded twice and a
// redelivered job for an already-recorded step is skipped. Step bodies stay at-least-once (crash mid-step).
import { PgBoss } from 'pg-boss';
import { PG_URL } from '../common.js';

export const Q = 'wf-step';
export const DLQ = 'wf-dlq';
export const TQ = 'wf-timeout';
const RETRY = { retryLimit: 2, retryDelay: 1, retryBackoff: true }; // 3 attempts, growing delays
const tx = (c) => ({ db: { executeSql: (text, values) => c.query(text, values) } });

export async function createBoss(max = 10) {
  const boss = new PgBoss({ connectionString: PG_URL, schema: 'pgboss', max, useListenNotify: true,
    superviseIntervalSeconds: 5, monitorIntervalSeconds: 5, queueCacheIntervalSeconds: 1 });
  boss.on('error', (e) => console.error('[pg-boss]', e.message));
  await boss.start();
  for (const [name, opts] of [[DLQ, {}], [TQ, { notify: true }], [Q, { notify: true, deadLetter: DLQ, heartbeatSeconds: 10 }]]) {
    if (!(await boss.getQueue(name))) await boss.createQueue(name, opts).catch((e) => { if (!/exists/.test(e.message)) throw e; });
  }
  return boss;
}

export async function initEngineSchema(pool) {
  await pool.query(`
    create table if not exists wf_runs (id text primary key, kind text not null, status text not null,
      input jsonb, state jsonb not null default '{}', wait jsonb, updated_at timestamptz not null default now());
    create table if not exists wf_steps (run text, step text, output jsonb, primary key (run, step));`);
}

// Start a run inside the caller's transaction (client `c`): the run row and its first job commit or roll back together.
export async function startRun(boss, c, kind, run, input) {
  await c.query(`insert into wf_runs(id,kind,status,input) values ($1,$2,'running',$3)`, [run, kind, JSON.stringify(input)]);
  await boss.send(Q, { run, kind }, { ...RETRY, ...tx(c) });
}

async function inTx(pool, fn) {
  const c = await pool.connect();
  try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; }
  finally { c.release(); }
}

// Human review: resumes only a run that is still waiting (conditional update = no race with the timeout job).
export const signal = (boss, pool, run, value) => inTx(pool, async (c) => {
  const { rows } = await c.query(`update wf_runs set status='running' where id=$1 and status='waiting' returning kind, wait`, [run]);
  if (!rows.length) return false;
  await boss.send(Q, { run, kind: rows[0].kind, step: rows[0].wait.onSignal, signal: value }, { ...RETRY, ...tx(c) });
  return true;
});

// flows[kind] = { first, steps: { name: async ({run,input,state,signal}) => ({ out, next?, wait?, end?, join? }) } }
export async function work(boss, pool, flows, concurrency) {
  const step = async ({ data: { run, kind, step: s, signal: sig } }) => {
    const flow = flows[kind];
    const name = s ?? flow.first;
    if ((await pool.query('select 1 from wf_steps where run=$1 and step=$2', [run, name])).rowCount) return; // redelivery
    const { rows: [r] } = await pool.query('select input, state from wf_runs where id=$1', [run]);
    const res = await flow.steps[name]({ run, input: r.input, state: r.state, signal: sig }); // side effect: at-least-once
    await inTx(pool, async (c) => {
      await c.query('select 1 from wf_runs where id=$1 for update', [run]); // serialises parallel branches (join)
      const out = JSON.stringify(res.out ?? null);
      if (!(await c.query('insert into wf_steps values ($1,$2,$3) on conflict do nothing', [run, name, out])).rowCount) return;
      await c.query(`update wf_runs set state = state || jsonb_build_object($2::text, $3::jsonb), updated_at=now() where id=$1`, [run, name, out]);
      for (const n of res.next ?? []) await boss.send(Q, { run, kind, step: n }, { ...RETRY, ...tx(c) });
      if (res.wait) {
        await c.query(`update wf_runs set status='waiting', wait=$2 where id=$1`, [run, JSON.stringify(res.wait)]);
        await boss.send(TQ, { run }, { startAfter: res.wait.timeoutS, ...tx(c) });
      }
      if (res.end) {
        const join = res.join ?? [name];
        const { rows: [{ n }] } = await c.query('select count(*)::int n from wf_steps where run=$1 and step = any($2)', [run, join]);
        if (n === join.length) await c.query('update wf_runs set status=$2 where id=$1', [run, res.end]);
      }
    });
  };
  const timeout = ({ data: { run } }) => inTx(pool, async (c) => {
    const { rows } = await c.query(`update wf_runs set status='running' where id=$1 and status='waiting' returning kind, wait`, [run]);
    if (rows.length) await boss.send(Q, { run, kind: rows[0].kind, step: rows[0].wait.onTimeout }, { ...RETRY, ...tx(c) });
  });
  // batchSize + burstWhenBatchFull: without it a worker sleeps one polling interval after every job (PoC 05)
  const opts = { localConcurrency: concurrency, batchSize: 5, burstWhenBatchFull: true, perJobResults: true,
    pollingIntervalSeconds: 0.5, notifyPollingIntervalSeconds: 0.5 };
  const batch = (fn) => async (jobs) => {
    const out = [];
    for (const job of jobs) {
      try { await fn(job); out.push({ id: job.id, status: 'completed' }); }
      catch (e) { out.push({ id: job.id, status: 'failed', output: { message: e.message } }); }
    }
    return out;
  };
  await boss.work(Q, opts, batch(step));
  await boss.work(TQ, { ...opts, localConcurrency: 2 }, batch(timeout));
}
