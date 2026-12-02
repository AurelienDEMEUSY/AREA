import { run, makeWorkerUtils, Logger } from 'graphile-worker';
import { PG_URL } from '../common.js';

export const info = { name: 'graphile', label: 'Graphile Worker', version: 'graphile-worker@0.18.0, PostgreSQL 18.7', license: 'MIT', extraContainers: 0, infra: ['poc-05-postgres'] };

const logger = new Logger(() => (level, msg) => { if (level === 'error' && !msg.startsWith('Failed task')) console.error('[graphile]', msg); });

export async function create() {
  const utils = await makeWorkerUtils({ connectionString: PG_URL, logger });
  await utils.migrate();
  let crontab;
  let runner;
  const spec = (o = {}) => ({
    ...(o.delayMs && { runAt: new Date(Date.now() + o.delayMs) }),
    ...(o.retryLimit != null && { maxAttempts: o.retryLimit + 1 }), // backoff is fixed by Graphile: exp(min(attempts,10)) s
  });
  return {
    enqueue: async (q, d, o) => (await utils.addJob(q, d, spec(o))).id,
    enqueueTx: async (client, q, d) => (await client.query('select id from graphile_worker.add_job($1, $2::json)', [q, JSON.stringify(d)])).rows[0].id,
    enqueueBatch: (q, ds) => utils.addJobs(ds.map((payload) => ({ identifier: q, payload }))),
    jobExists: (q, id) => utils.withPgClient(async (c) => (await c.query('select 1 from graphile_worker.jobs where id=$1', [id])).rowCount > 0),
    deadLetters: (q) => utils.withPgClient(async (c) => (await c.query(
      'select id from graphile_worker.jobs where task_identifier=$1 and attempts >= max_attempts and locked_at is null', [q])).rows.map((r) => r.id)),
    // utils.rescheduleJobs({ attempts: 0 }) silently keeps the old count (0 is dropped as falsy in 0.18.0),
    // so we call the official SQL function directly.
    replay: (q, ids) => utils.withPgClient((c) => c.query('select graphile_worker.reschedule_jobs($1::bigint[], now(), null, 0, null)', [ids])),
    // Graphile cron has minute granularity: the closest we can register is "every minute".
    async schedule(q) { crontab = `* * * * * ${q} {"kind":"tick"}`; },
    async work(q, handler, { concurrency }) {
      runner = await run({ connectionString: PG_URL, concurrency, noHandleSignals: true, logger, crontab, taskList: { [q]: async (payload) => handler(payload) } });
    },
    async close() { await runner?.stop(); await utils.release(); },
  };
}
