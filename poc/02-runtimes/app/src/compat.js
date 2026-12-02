// Compatibility checks against PostgreSQL 18: pg, pg-boss, drizzle-orm. Prints one JSON line.
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { drizzle } from 'drizzle-orm/node-postgres';
import { pgTable, serial, text } from 'drizzle-orm/pg-core';
import { eq, sql } from 'drizzle-orm';

const url = process.env.DATABASE_URL;
const tag = process.env.RUNTIME_TAG ?? 'x';
const out = {};

async function check(name, fn) {
  const t0 = performance.now();
  try {
    out[name] = { ok: true, detail: await fn(), ms: Math.round(performance.now() - t0) };
  } catch (e) {
    out[name] = { ok: false, error: String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ') };
  }
}

const withTimeout = (p, ms, what) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what}: timeout ${ms} ms`)), ms))]);

await check('pg', async () => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query('select version() as v, $1::int + 1 as two', [1]);
  await client.end();
  if (rows[0].two !== 2) throw new Error('bad result');
  return rows[0].v.split(' ').slice(0, 2).join(' ');
});

await check('pg_boss', async () => {
  const boss = new PgBoss({ connectionString: url });
  boss.on('error', () => {});
  await boss.start();
  const queue = `poc02-${tag}`;
  await boss.createQueue(queue);
  const done = new Promise((resolve) =>
    boss.work(queue, { pollingIntervalSeconds: 0.5 }, async ([job]) => resolve(job.data.n)),
  );
  await boss.send(queue, { n: 42 });
  const n = await withTimeout(done, 15000, 'job not processed');
  await boss.stop({ graceful: false, wait: false });
  if (n !== 42) throw new Error('bad job payload');
  return 'job processed';
});

await check('drizzle', async () => {
  const pool = new pg.Pool({ connectionString: url });
  const db = drizzle(pool);
  const t = pgTable(`poc02_items_${tag.replace(/\W/g, '_')}`, { id: serial('id').primaryKey(), name: text('name').notNull() });
  await db.execute(sql.raw(`drop table if exists poc02_items_${tag.replace(/\W/g, '_')}; create table poc02_items_${tag.replace(/\W/g, '_')} (id serial primary key, name text not null)`));
  await db.insert(t).values({ name: 'hello' });
  const rows = await db.select().from(t).where(eq(t.name, 'hello'));
  await pool.end();
  if (rows.length !== 1) throw new Error('bad rows');
  return `${rows.length} row`;
});

console.log(JSON.stringify(out));
process.exit(0);
