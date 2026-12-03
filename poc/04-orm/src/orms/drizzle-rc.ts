import { drizzle } from 'drizzle-orm-rc/node-postgres';
import { eq, sql } from 'drizzle-orm-rc';
import { fromDrizzle } from 'pg-boss';
import { hookEvents, nodes } from '../../drizzle/schema-rc.ts';
import { QUEUE, boom, type OrmCase } from '../common.ts';

export async function create(url: string): Promise<OrmCase> {
  const db = drizzle({ connection: { connectionString: url, max: 50 } });
  return {
    dedup: {
      onConflictDoNothing_returning: async (k) =>
        (await db.insert(hookEvents).values({ dedupKey: k }).onConflictDoNothing({ target: hookEvents.dedupKey }).returning({ id: hookEvents.id })).length === 1,
    },
    enqueue: (boss, key, fail) => db.transaction(async (tx) => {
      await tx.insert(hookEvents).values({ dedupKey: key });
      const id = await boss.send(QUEUE, { key }, { db: fromDrizzle(tx, sql) });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await db.insert(nodes).values(rows); },
    selectById: async (id) => (await db.select().from(nodes).where(eq(nodes.id, id)))[0],
    // Pas d'opérateur JSON dans l'API de requête 1.0 RC non plus : gabarit sql``.
    jsonFilter: async (repo) => (await db.select().from(nodes).where(sql`${nodes.config} @> ${JSON.stringify({ trigger: { repo } })}::jsonb`)).length,
    jsonApi: "sql`${nodes.config} @> ${json}::jsonb` (pas d'opérateur JSON typé)",
    close: () => db.$client.end(),
  };
}
