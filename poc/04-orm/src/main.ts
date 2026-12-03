// Tests (a) dédup, (b) enqueue transactionnel pg-boss, (c) filtre JSONB + EXPLAIN, (e) bench — pour chaque ORM.
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { URL_, QUEUE, captured, type OrmCase, type NodeRow } from './common.ts';

const ORMS = (process.env.ORMS ?? 'raw,drizzle,drizzle-rc,prisma,prisma8,typeorm,kysely,mikroorm,sequelize').split(',');
const KEYS = Number(process.env.KEYS ?? 100), PAR = Number(process.env.PAR ?? 50), RUNS = Number(process.env.RUNS ?? 3);
const N_INSERT = 10000, BATCH = 100, N_SELECT = 10000, N_JSON = 1000, DISTINCT = 1000;
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const errMsg = (e: any) => `${e?.code ?? e?.name ?? ''} ${String(e?.message ?? e).split('\n').filter(Boolean).slice(0, 3).join(' | ')}`.trim().slice(0, 240);

const admin = new pg.Pool({ connectionString: URL_, max: 4 });
const q = async (sql: string, v?: unknown[]) => (await admin.query(sql, v)).rows;

await q(`DROP TABLE IF EXISTS hook_events, nodes`);
await q(`CREATE TABLE hook_events(id SERIAL PRIMARY KEY, dedup_key TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
await q(`CREATE TABLE nodes(id SERIAL PRIMARY KEY, workflow_id INTEGER NOT NULL, kind TEXT NOT NULL, config JSONB NOT NULL)`);
// Deux index : GIN pour @> (containment) et B-tree d'expression pour config->'trigger'->>'repo'.
// fastupdate=off : sans pending list, le coût d'insertion ne dépend pas du moment où elle est vidée.
await q(`CREATE INDEX nodes_cfg_gin ON nodes USING GIN (config jsonb_path_ops) WITH (fastupdate = off)`);
await q(`CREATE INDEX nodes_repo_expr ON nodes ((config->'trigger'->>'repo'))`);

const boss = new PgBoss({ connectionString: URL_, max: 5 });
boss.on('error', (e) => log('pg-boss error', errMsg(e)));
await boss.start();
await boss.createQueue(QUEUE).catch(() => {});

const row = (i: number): NodeRow => ({ workflowId: i % 50, kind: 'trigger', config: { provider: 'github', trigger: { repo: `org/repo-${i % DISTINCT}`, events: ['push'] }, retries: i % 5 } });

async function dedup(c: OrmCase) {
  const out: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(c.dedup)) {
    const runs = [];
    for (let r = 0; r < RUNS; r++) {
      await q('TRUNCATE hook_events RESTART IDENTITY');
      let won = 0, lost = 0, unknown = 0, multi = 0; const errors: Record<string, number> = {};
      const t0 = performance.now();
      for (let k = 0; k < KEYS; k++) {
        const res = await Promise.all(Array.from({ length: PAR }, () => fn(`run${r}-key${k}`).catch((e) => { const m = errMsg(e); errors[m] = (errors[m] ?? 0) + 1; return 'err' as const; })));
        const w = res.filter((x) => x === true).length;
        won += w; lost += res.filter((x) => x === false).length; unknown += res.filter((x) => x === null).length; if (w > 1) multi++;
      }
      const rows = Number((await q('SELECT COUNT(*) AS n FROM hook_events'))[0].n);
      runs.push({ ms: Math.round(performance.now() - t0), winners: won, losers: lost, unknownOutcome: unknown, keysWithSeveralWinners: multi, rowsInTable: rows, errors });
    }
    // Une API qui ne dit pas qui a gagné (upsert) est "correcte" si 0 erreur et 1 ligne par clé ; canTellWinner le signale à part.
    const correct = runs.every((x) => x.rowsInTable === KEYS && Object.keys(x.errors).length === 0 && (x.unknownOutcome > 0 || (x.winners === KEYS && x.keysWithSeveralWinners === 0)));
    const totalErrors = runs.reduce((a, x) => a + Object.values(x.errors).reduce((s, n) => s + n, 0), 0);
    out[name] = { correct, canTellWinner: runs[0].unknownOutcome === 0, totalErrors, runs };
    log(`   dedup ${name}: correct=${correct} winners=${runs.map((x) => x.winners).join('/')} errors=${totalErrors}`, Object.keys(runs[0].errors)[0] ?? '');
  }
  return out;
}

async function enqueue(c: OrmCase) {
  const check = async (key: string) => ({
    events: Number((await q('SELECT COUNT(*) AS n FROM hook_events WHERE dedup_key = $1', [key]))[0].n),
    jobs: Number((await q(`SELECT COUNT(*) AS n FROM pgboss.job WHERE name = $1 AND data->>'key' = $2`, [QUEUE, key]))[0].n),
  });
  const tag = `${Date.now()}`;
  let failError: string | undefined, okError: string | undefined;
  try { await c.enqueue(boss, `enq-fail-${tag}`, true); } catch (e) { if ((e as Error).message !== 'boom') failError = errMsg(e); }
  try { await c.enqueue(boss, `enq-ok-${tag}`, false); } catch (e) { okError = errMsg(e); }
  const rolledBack = await check(`enq-fail-${tag}`); const committed = await check(`enq-ok-${tag}`);
  const pass = !failError && !okError && rolledBack.events === 0 && rolledBack.jobs === 0 && committed.events === 1 && committed.jobs === 1;
  return { pass, rolledBack, committed, ...(failError ? { failError } : {}), ...(okError ? { okError } : {}) };
}

async function bench(c: OrmCase) {
  const once = async (nIns: number, nSel: number, nJson: number) => {
    await q('TRUNCATE nodes RESTART IDENTITY');
    let t = performance.now();
    for (let i = 0; i < nIns; i += BATCH) await c.insertBatch(Array.from({ length: BATCH }, (_, j) => row(i + j)));
    const ins = nIns / ((performance.now() - t) / 1000);
    await q('VACUUM ANALYZE nodes'); // vide la pending list GIN : plan déterministe d'un ORM à l'autre
    t = performance.now();
    for (let k = 0; k < nSel; k++) await c.selectById(((k * 7919) % nIns) + 1);
    const sel = nSel / ((performance.now() - t) / 1000);
    t = performance.now();
    for (let k = 0; k < nJson; k++) await c.jsonFilter(`org/repo-${(k * 7) % DISTINCT}`);
    const js = nJson / ((performance.now() - t) / 1000);
    return { insertRowsPerSec: Math.round(ins), selectByPkPerSec: Math.round(sel), jsonFilterPerSec: Math.round(js) };
  };
  await once(1000, 1000, 100); // échauffement
  const runs: Awaited<ReturnType<typeof once>>[] = [];
  for (let r = 0; r < RUNS; r++) runs.push(await once(N_INSERT, N_SELECT, N_JSON));
  const med = (k: keyof (typeof runs)[0]) => median(runs.map((x) => x[k]));
  return { insertRowsPerSec: med('insertRowsPerSec'), selectByPkPerSec: med('selectByPkPerSec'), jsonFilterPerSec: med('jsonFilterPerSec'), runs };
}

// (c) sur les 10k lignes du dernier run de bench : SQL réellement émis + EXPLAIN.
async function jsonCheck(c: OrmCase) {
  captured.list = []; captured.on = true;
  const n = await c.jsonFilter('org/repo-42');
  captured.on = false;
  const sent = captured.list.filter((x) => /nodes/i.test(x.text) && /config/i.test(x.text)).at(-1);
  if (!sent) return { api: c.jsonApi, rowsReturned: n, expectedRows: N_INSERT / DISTINCT, error: 'SQL non capturé' };
  const plan = (await admin.query(`EXPLAIN ${sent.text}`, sent.values)).rows.map((r) => r['QUERY PLAN']).join('\n');
  return { api: c.jsonApi, rowsReturned: n, expectedRows: N_INSERT / DISTINCT, sql: sent.text, indexUsed: /nodes_cfg_gin|nodes_repo_expr/.test(plan), plan };
}

const outFile = new URL('../results/main.json', import.meta.url);
mkdirSync(new URL('../results/', import.meta.url), { recursive: true });
let results: Record<string, any> = {};
if (process.env.MERGE) { try { results = JSON.parse(readFileSync(outFile, 'utf8')); } catch {} }
// Le profil d'énergie change les débits d'un ordre de grandeur (portable sur batterie) : noté au début et à la fin.
const power = () => { try { return execSync('(powerprofilesctl get; cat /sys/class/power_supply/BAT*/status) 2>/dev/null; true').toString().trim().split('\n').join(' / '); } catch { return 'inconnu'; } };
results.meta = { date: new Date().toISOString(), node: process.version, powerAtStart: power(), postgres: (await q('SHOW server_version'))[0].server_version, params: { KEYS, PAR, RUNS, N_INSERT, BATCH, N_SELECT, N_JSON } };
results.orms ??= {};
for (const name of ORMS) {
  log(`== ${name}`);
  const r: Record<string, unknown> = {};
  let c: OrmCase | undefined;
  try {
    const mod = await import(`./orms/${name}.ts`);
    c = await mod.create(URL_) as OrmCase;
    const step = async (k: string, fn: () => Promise<unknown>) => { try { r[k] = await fn(); } catch (e) { r[k] = { error: errMsg(e) }; } if (k !== 'dedup') log(`   ${k}:`, JSON.stringify(r[k]).slice(0, 220)); };
    await step('dedup', () => dedup(c!));
    await step('enqueue', () => enqueue(c!));
    await step('bench', () => bench(c!));
    await step('json', () => jsonCheck(c!));
  } catch (e) { r.fatal = errMsg(e); log('   FATAL', r.fatal); }
  await c?.close().catch(() => {});
  results.orms[name] = r;
  writeFileSync(outFile, JSON.stringify(results, null, 2));
}
results.meta.powerAtEnd = power(); results.meta.endDate = new Date().toISOString();
writeFileSync(outFile, JSON.stringify(results, null, 2));
await boss.stop({ graceful: false }).catch(() => {});
await admin.end();
log('écrit', outFile.pathname);
process.exit(0);
