import { MikroORM, defineEntity, p, UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { fromKysely, type KyselyTransactionLike } from 'pg-boss';
import { QUEUE, boom, type OrmCase } from '../common.ts';

export const HookEvent = defineEntity({
  name: 'HookEvent', tableName: 'hook_events',
  properties: { id: p.integer().primary(), dedupKey: p.text().unique().fieldName('dedup_key') },
});
export const Node = defineEntity({
  name: 'Node', tableName: 'nodes',
  properties: {
    id: p.integer().primary(), workflowId: p.integer().fieldName('workflow_id'), kind: p.text(),
    config: p.json<{ provider: string; trigger: { repo: string; events: string[] }; retries: number }>(),
  },
});

export async function create(url: string): Promise<OrmCase> {
  const orm = await MikroORM.init({ clientUrl: url, entities: [HookEvent, Node], pool: { max: 50 }, debug: false });
  return {
    dedup: {
      // Idiomatique : unit of work (create + flush) et exception typée.
      persist_flush_catch_unique: async (k) => {
        const em = orm.em.fork(); em.create(HookEvent, { dedupKey: k });
        try { await em.flush(); return true; } catch (e) { if (e instanceof UniqueConstraintViolationException) return false; throw e; }
      },
      em_upsert: async (k) => { await orm.em.fork().upsert(HookEvent, { dedupKey: k }); return null; },
      qb_insert_onConflict_ignore: async (k) => (await orm.em.fork().createQueryBuilder(HookEvent).insert({ dedupKey: k }).onConflict('dedupKey').ignore().execute('run')).affectedRows === 1,
    },
    enqueue: (boss, key, fail) => orm.em.fork().transactional(async (em) => {
      em.create(HookEvent, { dedupKey: key }); await em.flush();
      // em.getConnection().execute() réécrit les paramètres ($1 -> erreur 42P02) ; le contexte de transaction
      // MikroORM 7 est une transaction Kysely, on la passe donc à l'adaptateur pg-boss fromKysely.
      const id = await boss.send(QUEUE, { key }, { db: fromKysely(em.getTransactionContext<KyselyTransactionLike & object>()!) });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { const em = orm.em.fork(); for (const r of rows) em.create(Node, r); await em.flush(); },
    selectById: (id) => orm.em.fork().findOne(Node, id),
    jsonFilter: async (repo) => (await orm.em.fork().find(Node, { config: { trigger: { repo } } })).length,
    jsonApi: 'em.find(Node, { config: { trigger: { repo } } })',
    close: () => orm.close(),
  };
}
