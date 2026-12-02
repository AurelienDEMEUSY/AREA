import pg from 'pg';
import { Kysely, PostgresDialect, sql, type Generated, type ColumnType } from 'kysely';
import { fromKysely } from 'pg-boss';
import { QUEUE, boom, type OrmCase, type NodeRow } from '../common.ts';

interface DB {
  hook_events: { id: Generated<number>; dedup_key: string; created_at: Generated<Date> };
  nodes: { id: Generated<number>; workflow_id: number; kind: string; config: ColumnType<NodeRow['config'], string, string> };
}

export async function create(url: string): Promise<OrmCase> {
  const db = new Kysely<DB>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url, max: 50 }) }) });
  return {
    dedup: {
      onConflict_doNothing_returning: async (k) =>
        (await db.insertInto('hook_events').values({ dedup_key: k }).onConflict((oc) => oc.column('dedup_key').doNothing()).returning('id').executeTakeFirst()) !== undefined,
    },
    enqueue: (boss, key, fail) => db.transaction().execute(async (trx) => {
      await trx.insertInto('hook_events').values({ dedup_key: key }).execute();
      const id = await boss.send(QUEUE, { key }, { db: fromKysely(trx) });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await db.insertInto('nodes').values(rows.map((r) => ({ workflow_id: r.workflowId, kind: r.kind, config: JSON.stringify(r.config) }))).execute(); },
    selectById: (id) => db.selectFrom('nodes').selectAll().where('id', '=', id).executeTakeFirst(),
    jsonFilter: async (repo) => (await db.selectFrom('nodes').selectAll().where(sql<boolean>`config @> ${JSON.stringify({ trigger: { repo } })}::jsonb`).execute()).length,
    jsonApi: "where(sql`config @> ${json}::jsonb`) (pas d'opérateur @> typé)",
    close: () => db.destroy(),
  };
}
