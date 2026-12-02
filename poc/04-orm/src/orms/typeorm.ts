import { DataSource, EntitySchema, JsonContains, QueryFailedError } from 'typeorm';
import { QUEUE, boom, type OrmCase, type NodeRow } from '../common.ts';

// EntitySchema plutôt que décorateurs : exécutable tel quel par Node (type stripping), mêmes métadonnées.
export const HookEvent = new EntitySchema<{ id: number; dedupKey: string }>({
  name: 'HookEvent', tableName: 'hook_events',
  columns: { id: { type: Number, primary: true, generated: 'increment' }, dedupKey: { type: 'text', name: 'dedup_key', unique: true } },
});
export const Node = new EntitySchema<{ id: number } & NodeRow>({
  name: 'Node', tableName: 'nodes',
  columns: { id: { type: Number, primary: true, generated: 'increment' }, workflowId: { type: 'int', name: 'workflow_id' }, kind: { type: 'text' }, config: { type: 'jsonb' } },
});

export async function create(url: string): Promise<OrmCase> {
  const ds = await new DataSource({ type: 'postgres', url, entities: [HookEvent, Node], extra: { max: 50 } }).initialize();
  const events = ds.getRepository(HookEvent); const nodes = ds.getRepository(Node);
  const isUnique = (e: unknown) => e instanceof QueryFailedError && (e.driverError as { code?: string })?.code === '23505';
  return {
    dedup: {
      insert_catch_23505: async (k) => { try { await events.insert({ dedupKey: k }); return true; } catch (e) { if (isUnique(e)) return false; throw e; } },
      upsert_skipUpdateIfNoValuesChanged: async (k) => (await events.upsert({ dedupKey: k }, { conflictPaths: ['dedupKey'], skipUpdateIfNoValuesChanged: true })).raw.length === 1,
      qb_orIgnore_returning: async (k) => (await ds.createQueryBuilder().insert().into(HookEvent).values({ dedupKey: k }).orIgnore().returning('id').execute()).raw.length === 1,
    },
    enqueue: (boss, key, fail) => ds.transaction(async (m) => {
      await m.insert(HookEvent, { dedupKey: key });
      // Pas d'adaptateur pg-boss pour TypeORM : executeSql sur le QueryRunner de la transaction.
      const id = await boss.send(QUEUE, { key }, { db: { executeSql: async (text, values) => ({ rows: (await m.queryRunner!.query(text, values as unknown[], true)).records }) } });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await nodes.insert(rows); },
    selectById: (id) => nodes.findOneBy({ id }),
    jsonFilter: async (repo) => (await nodes.find({ where: { config: JsonContains({ trigger: { repo } }) } })).length,
    jsonApi: 'find({ where: { config: JsonContains({ trigger: { repo } }) } })',
    close: () => ds.destroy(),
  };
}
