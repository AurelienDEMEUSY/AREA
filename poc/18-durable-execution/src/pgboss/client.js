import { makePool } from '../common.js';
import { createBoss, DLQ, initEngineSchema, Q, signal, startRun } from './engine.js';

export const info = {
  name: 'pgboss', label: 'pg-boss + mini-moteur maison', versions: 'pg-boss 12.40.1, pg 8.23.1, PostgreSQL 18.7',
  license: 'MIT', profile: null, services: ['poc-18-postgres'], restartContainer: 'poc-18-postgres',
  engineFiles: ['src/pgboss/engine.js'],
};

export async function connect() {
  const pool = makePool(10);
  await initEngineSchema(pool);
  const boss = await createBoss(10);
  const startTx = (c, kind, run, input) => startRun(boss, c, kind, run, input);
  return {
    ready: async () => (await pool.query('select 1')).rowCount === 1,
    async start(kind, run, input) {
      const c = await pool.connect();
      try { await c.query('begin'); await startTx(c, kind, run, input); await c.query('commit'); }
      catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
    },
    startInTx: async (c, kind, run, input) => { await startTx(c, kind, run, input); return { transactional: true }; },
    signal: (run, value) => signal(boss, pool, run, value),
    async status(run) {
      const { rows: [r] } = await pool.query('select status from wf_runs where id=$1', [run]);
      if (!r) return { status: 'unknown' };
      const dead = await boss.findJobs(DLQ, { data: { run } });
      if (dead.length) {
        const failed = (await boss.findJobs(Q, { data: { run } })).find((j) => j.state === 'failed');
        return { status: 'failed', raw: `job en dead-letter (${DLQ})`, error: failed?.output?.message ?? null };
      }
      return { status: { expired: 'completed', waiting: 'running' }[r.status] ?? r.status, output: r.status };
    },
    async replay(run) {
      const ids = (await boss.findJobs(DLQ, { data: { run } })).map((j) => j.id);
      const n = await boss.redrive(DLQ, { ids });
      return `boss.redrive(dead-letter, ids) : ${n} job(s) remis en file`;
    },
    close: () => boss.stop({ graceful: false, timeout: 1000 }).then(() => pool.end()),
  };
}
