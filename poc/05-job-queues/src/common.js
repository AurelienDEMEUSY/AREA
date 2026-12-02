import pg from 'pg';

export const PG_URL = process.env.PG_URL ?? 'postgres://poc:poc@127.0.0.1:43050/app';
export const REDIS = { host: '127.0.0.1', port: Number(process.env.VALKEY_PORT ?? 43051), maxRetriesPerRequest: null };
export const AMQP_URL = process.env.AMQP_URL ?? 'amqp://guest:guest@127.0.0.1:43052';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => Date.now();

export function makePool(max = 10) {
  return new pg.Pool({ connectionString: PG_URL, max });
}

// "App" tables, shared by all candidates: side effects (unique key -> duplicate counter) and an execution log.
export async function initAppSchema(pool) {
  await pool.query(`
    create table if not exists app_rows (id bigserial primary key, candidate text, note text);
    create table if not exists effects (candidate text, test text, key text, n int not null default 1,
      at timestamptz not null default clock_timestamp(), primary key (candidate, test, key));
    create table if not exists execlog (id bigserial primary key, candidate text, test text, key text,
      worker text, at timestamptz not null default clock_timestamp());
    create table if not exists flags (candidate text, key text, primary key (candidate, key));
  `);
}

export async function waitFor(fn, timeoutMs, stepMs = 100) {
  const t0 = now();
  while (now() - t0 < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
}

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}
export const median = (xs) => {
  const s = [...xs].filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
