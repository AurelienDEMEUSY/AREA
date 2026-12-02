import pg from 'pg';

export const PG_URL = process.env.PG_URL ?? 'postgres://poc:poc@127.0.0.1:50010/app';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => Date.now();

export function makePool(max = 10) {
  const pool = new pg.Pool({ connectionString: PG_URL, max });
  pool.on('error', () => {}); // test (e) restarts PostgreSQL: idle clients die, the pool reconnects on demand
  return pool;
}

// App tables shared by all candidates. execlog = one row per step execution (duplicates are visible).
export async function initAppSchema(pool) {
  await pool.query(`
    create table if not exists app_rows (id bigserial primary key, candidate text, run text);
    create table if not exists execlog (id bigserial primary key, candidate text, run text, step text,
      detail text, worker text, at timestamptz not null default clock_timestamp());
    create index if not exists execlog_run on execlog (candidate, run, step);
    create table if not exists flags (candidate text, run text, primary key (candidate, run));
  `);
}

export async function waitFor(fn, timeoutMs, stepMs = 200) {
  const t0 = now();
  while (now() - t0 < timeoutMs) {
    const v = await fn().catch(() => null); // transient errors (engine/DB restart) count as "not yet"
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
}

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

// Bounded-concurrency map (starting 2000 workflows with one request each).
export async function pmap(items, conc, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: conc }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
