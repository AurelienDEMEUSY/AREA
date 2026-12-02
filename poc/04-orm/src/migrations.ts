// (d) Migrations : même changement v1 -> v2 (+ hook_events.processed_at, + index nodes.workflow_id) ; l'outil produit-il du SQL relisible ?
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import pg from 'pg';
import { DataSource, EntitySchema } from 'typeorm';
import { MikroORM, defineEntity, p } from '@mikro-orm/postgresql';
import { URL_ } from './common.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = `${ROOT}results/migrations/`;
mkdirSync(OUT, { recursive: true });
const sh = (c: string) => execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const res: Record<string, unknown> = {};
const errMsg = (e: any) => String(e?.stderr ?? e?.message ?? e).slice(0, 300);
const save = (name: string, sql: string) => { writeFileSync(`${OUT}${name}.sql`, sql); return { generatesSql: sql.trim().length > 0, file: `results/migrations/${name}.sql`, statements: sql.split(';').filter((s) => s.trim()).length }; };

// drizzle-kit : hors ligne, diff entre deux snapshots de schéma TS.
try {
  rmSync(`${ROOT}.mig/drizzle`, { recursive: true, force: true });
  for (const v of ['v1', 'v2']) sh(`npx drizzle-kit generate --dialect postgresql --schema drizzle/mig/${v}.ts --out .mig/drizzle --name ${v}`);
  const f = readdirSync(`${ROOT}.mig/drizzle`).filter((x) => x.endsWith('.sql')).sort().at(-1)!;
  res.drizzle = { tool: 'drizzle-kit generate', needsDb: false, ...save('drizzle', readFileSync(`${ROOT}.mig/drizzle/${f}`, 'utf8')) };
} catch (e) { res.drizzle = { error: errMsg(e) }; }

// prisma migrate diff : hors ligne entre deux schémas .prisma (migrate dev ferait la même chose avec une base fantôme).
try {
  res.prisma = { tool: 'prisma migrate diff --from-schema --to-schema --script', needsDb: false, ...save('prisma', sh('npx prisma migrate diff --from-schema prisma/mig/v1.prisma --to-schema prisma/mig/v2.prisma --script')) };
} catch (e) { res.prisma = { error: errMsg(e) }; }

// TypeORM et MikroORM : diff contre une base réelle au schéma v1.
const admin = new pg.Client({ connectionString: URL_ }); await admin.connect();
const fresh = async (db: string) => { await admin.query(`DROP DATABASE IF EXISTS ${db}`); await admin.query(`CREATE DATABASE ${db}`); return URL_.replace(/\/[^/]+$/, `/${db}`); };

try {
  const url = await fresh('mig_typeorm');
  const ents = (v2: boolean) => [
    new EntitySchema({ name: 'HookEvent', tableName: 'hook_events', columns: {
      id: { type: Number, primary: true, generated: 'increment' }, dedupKey: { type: 'text', name: 'dedup_key', unique: true },
      createdAt: { type: 'timestamptz', name: 'created_at', createDate: true },
      ...(v2 ? { processedAt: { type: 'timestamptz', name: 'processed_at', nullable: true } } : {}) } }),
    new EntitySchema({ name: 'Node', tableName: 'nodes', columns: {
      id: { type: Number, primary: true, generated: 'increment' }, workflowId: { type: 'int', name: 'workflow_id' }, kind: { type: 'text' }, config: { type: 'jsonb' } },
      indices: v2 ? [{ name: 'nodes_workflow_id_idx', columns: ['workflowId'] }] : [] }),
  ];
  const v1 = await new DataSource({ type: 'postgres', url, entities: ents(false), synchronize: true }).initialize(); await v1.destroy();
  const v2 = await new DataSource({ type: 'postgres', url, entities: ents(true) }).initialize();
  // Même mécanique que `typeorm migration:generate` (SchemaBuilder.log()).
  const log = await v2.driver.createSchemaBuilder().log();
  await v2.destroy();
  res.typeorm = { tool: 'typeorm migration:generate (SchemaBuilder.log)', needsDb: true, ...save('typeorm', log.upQueries.map((x) => `${x.query};`).join('\n')) };
} catch (e) { res.typeorm = { error: errMsg(e) }; }

try {
  const url = await fresh('mig_mikro');
  const ents = (v2: boolean) => [
    defineEntity({ name: 'HookEvent', tableName: 'hook_events', properties: {
      id: p.integer().primary(), dedupKey: p.text().unique().fieldName('dedup_key'),
      createdAt: p.datetime().fieldName('created_at').columnType('timestamptz').defaultRaw('now()'),
      ...(v2 ? { processedAt: p.datetime().fieldName('processed_at').columnType('timestamptz').nullable() } : {}) } }),
    defineEntity({ name: 'Node', tableName: 'nodes', ...(v2 ? { indexes: [{ name: 'nodes_workflow_id_idx', properties: ['workflowId'] }] } : {}), properties: {
      id: p.integer().primary(), workflowId: p.integer().fieldName('workflow_id'), kind: p.text(), config: p.json() } }),
  ];
  const o1 = await MikroORM.init({ clientUrl: url, entities: ents(false) }); await o1.schema.create(); await o1.close();
  const o2 = await MikroORM.init({ clientUrl: url, entities: ents(true) });
  // Même moteur de diff que `mikro-orm migration:create` (paquet @mikro-orm/migrations).
  const sql = await o2.schema.getUpdateSchemaSQL({ wrap: false }); await o2.close();
  res.mikroorm = { tool: 'SchemaGenerator.getUpdateSchemaSQL (= migration:create)', needsDb: true, ...save('mikroorm', sql) };
} catch (e) { res.mikroorm = { error: errMsg(e) }; }
await admin.query('DROP DATABASE IF EXISTS mig_typeorm'); await admin.query('DROP DATABASE IF EXISTS mig_mikro'); await admin.end();

for (const k of ['kysely', 'sequelize', 'raw']) res[k] = { generatesSql: false, tool: k === 'kysely' ? 'Migrator : migrations écrites à la main (up/down en TS)' : k === 'sequelize' ? 'sequelize-cli : squelettes vides à remplir ; sync({ alter }) non relisible' : 'aucun', needsDb: false };
writeFileSync(`${ROOT}results/migrations.json`, JSON.stringify(res, null, 2));
console.log(JSON.stringify(res, null, 1));
process.exit(0);
