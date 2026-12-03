// Prisma 8 RC (réécriture TypeScript, paquet @prisma/orm-postgres) : client et contrat vivent dans le sous-paquet prisma8/.
import pg from 'pg';
import type { Db as IDatabase } from 'pg-boss';
import { makeDb } from '../../prisma8/src/db.ts';
import { QUEUE, boom, type OrmCase } from '../common.ts';

type Db = ReturnType<typeof makeDb>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

// fromPrisma(tx) de pg-boss appelle tx.$queryRawUnsafe, absent de Prisma 8. Adaptateur maison sur le canal raw :
// le texte `$1..$n` de pg-boss est redécoupé en gabarit, et la ligne retournée doit être déclarée colonne par colonne.
// ponytail: ne déclare que `id` (ce que send() lit) ; un appel pg-boss qui lit d'autres colonnes les perdrait.
const fromPrisma8 = (tx: Tx): IDatabase => ({
  async executeSql(text, values = []) {
    const parts = text.split(/\$(\d+)/);
    const strings = parts.filter((_, i) => i % 2 === 0);
    const args = parts.filter((_, i) => i % 2 === 1).map((n) => values[Number(n) - 1]);
    const tpl = Object.assign([...strings], { raw: [...strings] }) as unknown as TemplateStringsArray;
    return { rows: await tx.query(tx.raw.sql(tpl, ...(args as string[])).returnsRow({ id: 'pg/text@1' }).build()) };
  },
});

export async function create(url: string): Promise<OrmCase> {
  const pool = new pg.Pool({ connectionString: url, max: 50 });
  const db = makeDb(pool);
  const { HookEvent, Node } = db.orm.public;
  return {
    dedup: {
      // Idiomatique comme en Prisma 7 : upsert à update vide. Ne dit pas qui a gagné.
      upsert_emptyUpdate: async (k) => { await HookEvent.upsert({ create: { dedupKey: k }, update: {}, conflictOn: { dedupKey: k } }); return null; },
      create_catch_23505: async (k) => { try { await HookEvent.create({ dedupKey: k }); return true; } catch (e: any) { if (e?.sqlState === '23505') return false; throw e; } },
      createAll_onConflictSkip: async (k) => (await HookEvent.createAll([{ dedupKey: k }], { onConflict: 'skip', conflictOn: ['dedupKey'] })).length === 1,
      rawSql_on_conflict: async (k) => (await db.query(db.raw.sql`INSERT INTO hook_events(dedup_key) VALUES (${k}) ON CONFLICT (dedup_key) DO NOTHING RETURNING id`.returnsRow({ id: 'pg/int4@1' }).build())).length === 1,
    },
    enqueue: (boss, key, fail) => db.transaction(async (tx) => {
      await tx.orm.public.HookEvent.create({ dedupKey: key });
      const id = await boss.send(QUEUE, { key }, { db: fromPrisma8(tx) });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await Node.createAndCount(rows); },
    selectById: (id) => Node.where({ id }).first(),
    // Aucun opérateur JSON sur le champ (eq/neq/lt/…/in/isNull seulement) : canal SQL brut, colonnes du résultat déclarées.
    jsonFilter: async (repo) => (await db.query(db.raw.sql`SELECT id, workflow_id, kind, config FROM nodes WHERE config @> ${JSON.stringify({ trigger: { repo } })}::jsonb`
      .returnsRow({ id: 'pg/int4@1', workflow_id: 'pg/int4@1', kind: 'pg/text@1', config: 'pg/jsonb@1' }).build())).length,
    jsonApi: "db.raw.sql`… WHERE config @> ${json}::jsonb`.returnsRow({…}) (pas d'opérateur JSON dans l'ORM)",
    close: async () => { await db.close(); await pool.end(); },
  };
}
