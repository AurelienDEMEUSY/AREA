import { PgBoss } from 'pg-boss';
import { PG_URL } from '../common.js';

export const info = { name: 'pgboss', label: 'pg-boss', version: 'pg-boss@12.40.1, PostgreSQL 18.7', license: 'MIT', extraContainers: 0, infra: ['poc-05-postgres'] };

const QUEUES = ['qa', 'qb', 'qc', 'qd_dlq', 'qd', 'qe', 'qf', 'qg'];

export async function create() {
  const boss = new PgBoss({ connectionString: PG_URL, schema: 'pgboss', max: 15, useListenNotify: true,
    // tuned down from 60 s defaults: heartbeat-expiry detection (b) and burst-mode backlog stats (c, g)
    superviseIntervalSeconds: 5, monitorIntervalSeconds: 5, queueCacheIntervalSeconds: 1 });
  boss.on('error', (e) => console.error('[pg-boss]', e.message));
  await boss.start();
  for (const name of QUEUES) {
    if (await boss.getQueue(name)) continue;
    await boss.createQueue(name, {
      notify: true,
      ...(name === 'qb' && { heartbeatSeconds: 10 }), // minimum allowed; crash detection relies on it
      ...(name === 'qd' && { deadLetter: 'qd_dlq' }),
    }).catch((e) => { if (!/exists/.test(e.message)) throw e; });
  }
  const sendOpts = (o = {}) => ({
    ...(o.delayMs && { startAfter: Math.round(o.delayMs / 1000) }),
    ...(o.retryLimit != null && { retryLimit: o.retryLimit, retryDelay: (o.backoffMs ?? 1000) / 1000, retryBackoff: true }),
  });
  return {
    boss,
    enqueue: (q, d, o) => boss.send(q, d, sendOpts(o)),
    enqueueTx: (client, q, d) => boss.send(q, d, { db: { executeSql: (text, values) => client.query(text, values) } }),
    enqueueBatch: (q, ds) => boss.insert(q, ds.map((data) => ({ data }))),
    jobExists: async (q, id) => (await boss.findJobs(q, { id })).length > 0,
    deadLetters: async () => (await boss.findJobs('qd_dlq')).map((j) => j.id),
    replay: (q, ids) => boss.redrive('qd_dlq', { ids }),
    schedule: (q, everyS) => boss.schedule(q, `*/${everyS} * * * * *`, { kind: 'tick' }, { precision: 'second' }),
    // batchSize + burstWhenBatchFull: without it each local worker sleeps a polling interval after every job
    // (measured: ~40 jobs/s). perJobResults settles each job of the batch on its own (retries stay per job).
    work: (q, handler, { concurrency }) =>
      boss.work(q, { localConcurrency: concurrency, batchSize: 5, burstWhenBatchFull: true, perJobResults: true,
        pollingIntervalSeconds: 0.5, notifyPollingIntervalSeconds: 0.5 }, async (jobs) => {
        const out = [];
        for (const job of jobs) {
          try { await handler(job.data); out.push({ id: job.id, status: 'completed' }); }
          catch (e) { out.push({ id: job.id, status: 'failed', output: { message: e.message } }); }
        }
        return out;
      }),
    close: () => boss.stop({ graceful: true, timeout: 3000 }),
  };
}
