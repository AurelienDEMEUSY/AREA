import { PrismaPg } from '@prisma/adapter-pg';
import { fromPrisma } from 'pg-boss';
import { PrismaClient, Prisma } from '../generated/prisma/client.ts';
import { QUEUE, boom, type OrmCase } from '../common.ts';

export async function create(url: string): Promise<OrmCase> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 50 }) });
  await prisma.$connect();
  const isP2002 = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
  return {
    dedup: {
      // Idiomatique : upsert. Ne dit pas si l'appel a créé la ligne.
      upsert: async (k) => { await prisma.hookEvent.upsert({ where: { dedupKey: k }, create: { dedupKey: k }, update: {} }); return null; },
      // update non vide : Prisma peut alors émettre un vrai INSERT ... ON CONFLICT DO UPDATE (« native upsert »).
      upsert_nonEmptyUpdate: async (k) => { await prisma.hookEvent.upsert({ where: { dedupKey: k }, create: { dedupKey: k }, update: { dedupKey: k } }); return null; },
      create_catch_P2002: async (k) => { try { await prisma.hookEvent.create({ data: { dedupKey: k } }); return true; } catch (e) { if (isP2002(e)) return false; throw e; } },
      createManyAndReturn_skipDuplicates: async (k) => (await prisma.hookEvent.createManyAndReturn({ data: [{ dedupKey: k }], skipDuplicates: true, select: { id: true } })).length === 1,
      queryRaw_on_conflict: async (k) => (await prisma.$queryRaw<{ id: number }[]>`INSERT INTO hook_events(dedup_key) VALUES (${k}) ON CONFLICT (dedup_key) DO NOTHING RETURNING id`).length === 1,
    },
    enqueue: (boss, key, fail) => prisma.$transaction(async (tx) => {
      await tx.hookEvent.create({ data: { dedupKey: key } });
      const id = await boss.send(QUEUE, { key }, { db: fromPrisma(tx) });
      if (fail) boom();
      return id;
    }),
    insertBatch: async (rows) => { await prisma.node.createMany({ data: rows }); },
    selectById: (id) => prisma.node.findUnique({ where: { id } }),
    jsonFilter: async (repo) => (await prisma.node.findMany({ where: { config: { path: ['trigger', 'repo'], equals: repo } } })).length,
    jsonApi: "findMany({ where: { config: { path: ['trigger','repo'], equals } } })",
    close: () => prisma.$disconnect(),
  };
}
