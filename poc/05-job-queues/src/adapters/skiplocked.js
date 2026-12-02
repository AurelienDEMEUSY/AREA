// Hand-rolled PostgreSQL queue: FOR UPDATE SKIP LOCKED + lease (visibility timeout) + backoff + dead status.
import { makePool, sleep } from '../common.js';

const LEASE_S = 10; // a crashed worker's job is re-claimable LEASE_S after its last heartbeat
export const info = { name: 'skiplocked', label: 'SQL maison (SKIP LOCKED)', version: 'pg@8.23.1, PostgreSQL 18.7', license: 'n/a (code maison) / PostgreSQL License', extraContainers: 0, infra: ['poc-05-postgres'] };

export async function create() {
  const pool = makePool(20);
  await pool.query(`
    create table if not exists sl_jobs (id bigserial primary key, queue text not null, data jsonb not null,
      run_at timestamptz not null default now(), status text not null default 'queued', -- queued|running|done|dead
      attempts int not null default 0, max_attempts int not null default 3, backoff_ms int not null default 1000,
      locked_until timestamptz, last_error text);
    create index if not exists sl_jobs_ready on sl_jobs (queue, run_at) where status in ('queued','running');
    create table if not exists sl_ticks (name text, slot bigint, primary key (name, slot));`);
  let running = true;
  const timers = [];
  const ins = `insert into sl_jobs(queue,data,run_at,max_attempts,backoff_ms) values ($1,$2,now()+make_interval(secs=>$3),$4,$5) returning id`;
  const args = (q, d, o = {}) => [q, d, (o.delayMs ?? 0) / 1000, (o.retryLimit ?? 2) + 1, o.backoffMs ?? 1000];

  return {
    enqueue: async (q, d, o) => (await pool.query(ins, args(q, d, o))).rows[0].id,
    enqueueTx: async (client, q, d) => (await client.query(ins, args(q, d))).rows[0].id,
    enqueueBatch: (q, ds) => pool.query('insert into sl_jobs(queue,data) select $1, x from unnest($2::jsonb[]) x', [q, ds]),
    jobExists: async (q, id) => (await pool.query('select 1 from sl_jobs where id=$1', [id])).rowCount > 0,
    deadLetters: async (q) => (await pool.query(`select id from sl_jobs where queue=$1 and status='dead'`, [q])).rows.map((r) => r.id),
    replay: (q, ids) => pool.query(`update sl_jobs set status='queued', attempts=0, run_at=now() where id = any($1)`, [ids]),
    async schedule(q, everyS) {
      // each replica tries every second; the (name, slot) primary key lets exactly one insert win per slot
      const tick = () => pool.query(`with t as (insert into sl_ticks values ($1, floor(extract(epoch from now())/$2)) on conflict do nothing returning 1)
        insert into sl_jobs(queue,data) select $1, '{"kind":"tick"}' from t`, [q, everyS]).catch(() => {});
      timers.push(setInterval(tick, 1000));
    },
    async work(q, handler, { concurrency }) {
      const loop = async () => {
        while (running) {
          const { rows } = await pool.query(`update sl_jobs set status='running', attempts=attempts+1, locked_until=now()+make_interval(secs=>$2)
            where id = (select id from sl_jobs where queue=$1 and ((status='queued' and run_at<=now()) or (status='running' and locked_until<now()))
                        order by run_at limit 1 for update skip locked) returning *`, [q, LEASE_S]);
          const job = rows[0];
          if (!job) { await sleep(100); continue; } // ponytail: 100 ms polling; LISTEN/NOTIFY would cut idle latency
          const hb = setInterval(() => pool.query('update sl_jobs set locked_until=now()+make_interval(secs=>$2) where id=$1', [job.id, LEASE_S]), (LEASE_S * 1000) / 3);
          try {
            await handler(job.data);
            await pool.query(`update sl_jobs set status='done', locked_until=null where id=$1`, [job.id]);
          } catch (e) {
            await pool.query(`update sl_jobs set last_error=$2, locked_until=null,
              status = case when attempts >= max_attempts then 'dead' else 'queued' end,
              run_at = now() + make_interval(secs => backoff_ms * power(2, attempts-1) / 1000.0) where id=$1`, [job.id, String(e.message)]);
          } finally { clearInterval(hb); }
        }
      };
      for (let i = 0; i < concurrency; i++) loop().catch((e) => { console.error(e); process.exit(1); });
    },
    async close() { running = false; timers.forEach(clearInterval); await sleep(150); await pool.end().catch(() => {}); },
  };
}
