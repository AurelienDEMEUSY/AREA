// Harnais unique : pour chaque SGBD, démarrage à froid (x3), RAM au repos, puis tests (a) à (f).
// Les SGBD sont testés un par un (un seul conteneur actif à la fois).
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import pg from 'pg';
import mysql from 'mysql2/promise';
import { dialects, openPg, openMysql, openSqlite } from './sql.mjs';
import { setupSchema, atomicity, ddlTx, jsonTest, cascade, skipLocked, seedJobs, median, count, errMsg } from './tests-sql.mjs';
import { openMongo, mongoProbe, setupMongo, mongoDedup, mongoAtomicity, mongoDdl, mongoJson, mongoCascade, mongoClaim } from './mongo.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EVENTS = Number(process.env.EVENTS ?? 1000), DUPS = Number(process.env.DUPS ?? 20), CONC = Number(process.env.CONC ?? 100);
const RUNS = Number(process.env.RUNS ?? 3), STARTS = Number(process.env.STARTS ?? 3);
const sh = (c) => execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const PG = { host: '127.0.0.1', user: 'postgres', password: 'poc', database: 'poc' };
const MY = { host: '127.0.0.1', user: 'root', password: 'poc', database: 'poc' };
const CR = { host: '127.0.0.1', user: 'root', database: 'defaultdb' };
const mysqlProbe = (port) => async () => { const c = await mysql.createConnection({ ...MY, port, connectTimeout: 1000 }); await c.query('SELECT 1'); await c.end(); };
const pgProbe = (cfg) => async () => { const c = new pg.Client({ ...cfg, connectionTimeoutMillis: 1000 }); try { await c.connect(); await c.query('SELECT 1'); } finally { await c.end().catch(() => {}); } };

const CANDIDATES = {
  postgres: { svc: 'postgres', image: 'postgres:18.7', licence: 'PostgreSQL License (permissive, type MIT/BSD)', kind: 'sql', dialect: 'postgres', probe: pgProbe({ ...PG, port: 42001 }), open: () => openPg({ ...PG, port: 42001 }), versionSql: 'SHOW server_version' },
  mysql84: { svc: 'mysql84', image: 'mysql:8.4.13', licence: 'GPLv2 (Community Edition ; licence commerciale Oracle disponible)', kind: 'sql', dialect: 'mysql', probe: mysqlProbe(42002), open: () => openMysql({ ...MY, port: 42002 }), versionSql: 'SELECT VERSION() AS v' },
  mysql97: { svc: 'mysql97', image: 'mysql:9.7.4', licence: 'GPLv2 (Community Edition ; licence commerciale Oracle disponible)', kind: 'sql', dialect: 'mysql', probe: mysqlProbe(42003), open: () => openMysql({ ...MY, port: 42003 }), versionSql: 'SELECT VERSION() AS v' },
  mariadb: { svc: 'mariadb', image: 'mariadb:11.8.10', licence: 'GPLv2', kind: 'sql', dialect: 'mariadb', probe: mysqlProbe(42004), open: () => openMysql({ ...MY, port: 42004 }), versionSql: 'SELECT VERSION() AS v' },
  mongo: { svc: 'mongo', image: 'mongo:8.0.38', licence: 'SSPL v1 (Server Side Public License, non OSI)', kind: 'mongo', probe: () => mongoProbe('mongodb://127.0.0.1:42005/'), open: () => openMongo('mongodb://127.0.0.1:42005/') },
  sqlite: { svc: null, image: null, licence: 'Domaine public', kind: 'sqlite', dialect: 'sqlite' },
  cockroach: { svc: 'cockroach', image: 'cockroachdb/cockroach:v26.4.1', licence: 'CockroachDB Software License (propriétaire, source disponible ; gratuit sous conditions, télémétrie obligatoire en version gratuite)', kind: 'sql', dialect: 'cockroach', probe: pgProbe({ ...CR, port: 42006 }), open: () => openPg({ ...CR, port: 42006 }), versionSql: 'SELECT version() AS v' },
};
const VOLUMES = { postgres: ['poc-03-pg'], mysql84: ['poc-03-mysql84'], mysql97: ['poc-03-mysql97'], mariadb: ['poc-03-mariadb'], mongo: ['poc-03-mongo-db', 'poc-03-mongo-cfg'], cockroach: ['poc-03-crdb'] };

const down = (svc) => { sh(`docker compose rm -sfv ${svc}`); for (const v of VOLUMES[svc]) sh(`docker volume rm -f ${v}`); };

async function coldStart(c) {
  down(c.svc);
  const t0 = performance.now();
  sh(`docker compose up -d ${c.svc}`);
  for (;;) {
    try { await c.probe(); return Math.round(performance.now() - t0); } catch { if (performance.now() - t0 > 240000) throw new Error('not ready after 240 s'); await sleep(100); }
  }
}

function memMiB(container) {
  const raw = sh(`docker stats --no-stream --format '{{.MemUsage}}' ${container}`).split('/')[0].trim();
  const n = parseFloat(raw); const unit = raw.replace(/[\d.\s]/g, '');
  return Math.round(n * ({ B: 1 / 1048576, KiB: 1 / 1024, MiB: 1, GiB: 1024 }[unit] ?? NaN));
}

// Ordre "en rafale" : les 20 livraisons d'un même événement se suivent, donc ~5 clés x 20 doublons sont en vol en même temps.
const burstKeys = (prefix, events, dups) => Array.from({ length: events * dups }, (_, i) => `${prefix}-${Math.floor(i / dups)}`);

async function runDedupAsync(fn, keys, conc) {
  const perKey = new Map(); const errors = {}; let i = 0, winners = 0;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: conc }, async () => {
    while (i < keys.length) {
      const k = keys[i++];
      try { if (await fn(k)) { winners++; perKey.set(k, (perKey.get(k) ?? 0) + 1); } } catch (e) { const m = errMsg(e); errors[m] = (errors[m] ?? 0) + 1; }
    }
  }));
  const ms = performance.now() - t0;
  return { ms: Math.round(ms), opsPerSec: Math.round(keys.length / ms * 1000), winners, keysWithSeveralWinners: [...perKey.values()].filter((v) => v > 1).length, errors };
}

async function runDedupSqlite(path, { sql, immediate }, keys, conc) {
  const workers = Array.from({ length: conc }, (_, w) => new Worker(new URL('./sqlite-worker.mjs', import.meta.url), { workerData: { path, sql, immediate, task: 'dedup', keys: keys.filter((_, j) => j % conc === w) } }));
  await Promise.all(workers.map((w) => new Promise((r) => w.once('message', r))));
  const t0 = performance.now();
  const outs = await Promise.all(workers.map((w) => { const p = new Promise((r) => w.once('message', r)); w.postMessage('go'); return p; }));
  const ms = performance.now() - t0;
  const perKey = new Map(); const errors = {};
  for (const o of outs) { for (const k of o.won) perKey.set(k, (perKey.get(k) ?? 0) + 1); for (const [m, n] of Object.entries(o.errors)) errors[m] = (errors[m] ?? 0) + n; }
  return { ms: Math.round(ms), opsPerSec: Math.round(keys.length / ms * 1000), winners: [...perKey.values()].reduce((a, b) => a + b, 0), keysWithSeveralWinners: [...perKey.values()].filter((v) => v > 1).length, errors };
}

async function dedupSuite(variants, reset, countRows) {
  const out = {};
  for (const [name, run] of Object.entries(variants)) {
    try {
      await reset(); await run(burstKeys('warm', 100, DUPS)); // échauffement (pool rempli, plans en cache)
      const runs = [];
      for (let r = 0; r < RUNS; r++) { await reset(); const res = await run(burstKeys('evt', EVENTS, DUPS)); res.rowsInTable = await countRows(); runs.push(res); }
      const correct = runs.every((x) => x.winners === EVENTS && x.keysWithSeveralWinners === 0 && x.rowsInTable === EVENTS && Object.keys(x.errors).length === 0);
      out[name] = { correct, opsPerSecMedian: median(runs.map((x) => x.opsPerSec)), runs };
    } catch (e) { out[name] = { correct: false, error: errMsg(e) }; }
    log(`   dedup ${name}:`, out[name].error ?? `correct=${out[name].correct} median=${out[name].opsPerSecMedian} ops/s winners=${out[name].runs.map((x) => x.winners).join('/')}`);
  }
  return out;
}

const safe = async (name, fn) => { try { const r = await fn(); log(`   ${name}:`, JSON.stringify(r).slice(0, 180)); return r; } catch (e) { log(`   ${name}: ERROR`, errMsg(e)); return { error: errMsg(e) }; } };

async function testDb(key) {
  const c = CANDIDATES[key];
  const r = { image: c.image, licence: c.licence, concurrency: CONC, events: EVENTS, duplicatesPerEvent: DUPS };
  if (c.svc) {
    r.imageSizeMB = Math.round(Number(sh(`docker image inspect -f '{{.Size}}' ${c.image}`)) / 1e6);
    const starts = [];
    for (let s = 0; s < STARTS; s++) { starts.push(await coldStart(c)); log(`   cold start #${s + 1}: ${starts.at(-1)} ms`); }
    r.startup = { coldStartToFirstQueryMs: starts, medianMs: median(starts), note: 'docker compose up (volume vide, init incluse) -> première requête réussie' };
    sh(`docker compose up -d --wait ${c.svc}`); // healthcheck Docker
    await sleep(10000);
    const mem = []; for (let s = 0; s < 3; s++) { mem.push(memMiB(`poc-03-${c.svc}`)); await sleep(1000); }
    r.idleRamMiB = median(mem);
  } else { r.imageSizeMB = 0; r.startup = { note: 'bibliothèque embarquée (node:sqlite), pas de serveur' }; r.idleRamMiB = null; }

  if (c.kind === 'mongo') {
    const m = await c.open();
    r.version = (await m.db.admin().command({ buildInfo: 1 })).version; r.driver = 'mongodb 7.9.1';
    await setupMongo(m);
    const col = m.db.collection('hook_events');
    r.dedup = await dedupSuite(Object.fromEntries(Object.entries(mongoDedup).map(([n, mk]) => { const fn = mk(m); return [n, (keys) => runDedupAsync(fn, keys, CONC)]; })), () => col.deleteMany({}), () => col.countDocuments());
    r.atomicity = await safe('atomicity', () => mongoAtomicity(m));
    r.transactionalDdl = await safe('ddl', () => mongoDdl(m));
    r.json = await safe('json', () => mongoJson(m));
    r.cascade = await safe('cascade', () => mongoCascade(m));
    r.skipLocked = await safe('skipLocked', () => mongoClaim(m));
    await m.close();
  } else {
    const d = dialects[c.dialect];
    let db, path;
    if (c.kind === 'sqlite') {
      mkdirSync(`${ROOT}.data`, { recursive: true }); path = `${ROOT}.data/poc.sqlite`;
      for (const f of ['', '-wal', '-shm']) rmSync(path + f, { force: true });
      db = await openSqlite(path);
      r.version = (await db.q('SELECT sqlite_version() AS v')).rows[0].v; r.driver = `node:sqlite (Node ${process.version})`;
      r.pragmas = { journal_mode: (await db.q('PRAGMA journal_mode')).rows[0].journal_mode, synchronous: (await db.q('PRAGMA synchronous')).rows[0].synchronous, busy_timeout_ms: 10000 };
    } else {
      db = await c.open();
      r.version = String(Object.values((await db.q(c.versionSql)).rows[0])[0]); r.driver = c.dialect.startsWith('m') ? 'mysql2 3.26.0' : 'pg 8.23.1';
    }
    log(`   version ${r.version}`);
    await setupSchema(db, d);
    const reset = () => db.q(d.truncate('hook_events'));
    const countRows = () => count(db, 'SELECT COUNT(*) AS n FROM hook_events');
    const variants = c.kind === 'sqlite'
      ? Object.fromEntries(Object.entries(d.dedupSql).map(([n, v]) => [n, (keys) => runDedupSqlite(path, v, keys, CONC)]))
      : Object.fromEntries(Object.entries(d.dedup).map(([n, mk]) => { const fn = mk(db); return [n, (keys) => runDedupAsync(fn, keys, CONC)]; }));
    r.dedup = await dedupSuite(variants, reset, countRows);
    r.atomicity = await safe('atomicity', () => atomicity(db, d));
    r.transactionalDdl = await safe('ddl', () => ddlTx(db, d));
    // CockroachDB >= 25.1 : autocommit_before_ddl=true par défaut (le DDL valide la transaction en cours).
    if (c.dialect === 'cockroach') r.transactionalDdlAutocommitBeforeDdlOff = await safe('ddl (autocommit_before_ddl=false)', () => ddlTx(db, { ...d, ddlPre: ['SET autocommit_before_ddl = false'] }));
    r.json = await safe('json', () => jsonTest(db, d));
    if (c.kind === 'sqlite') {
      const off = await openSqlite(path, { foreignKeys: false });
      r.cascadeForeignKeysPragmaOff = await safe('cascade (PRAGMA foreign_keys=OFF, défaut SQLite)', () => cascade(off, d, 'fkoff'));
      await off.close();
    }
    r.cascade = await safe('cascade', () => cascade(db, d));
    if (c.kind === 'sqlite') {
      r.skipLocked = await safe('skipLocked', async () => {
        let syntax; try { await db.q(d.skipLocked); syntax = 'accepted'; } catch (e) { syntax = errMsg(e); }
        await seedJobs(db, d, 1000);
        const ws = Array.from({ length: 10 }, (_, w) => new Worker(new URL('./sqlite-worker.mjs', import.meta.url), { workerData: { path, sql: d.claimSql, task: 'claim', worker: w } }));
        await Promise.all(ws.map((w) => new Promise((res) => w.once('message', res))));
        const t0 = performance.now();
        const outs = await Promise.all(ws.map((w) => { const p = new Promise((res) => w.once('message', res)); w.postMessage('go'); return p; }));
        const claimed = outs.flatMap((o) => o.won); const errors = Object.assign({}, ...outs.map((o) => o.errors));
        const unique = new Set(claimed).size;
        return { supported: false, skipLockedSyntax: syntax, note: 'UPDATE ... RETURNING atomique (un seul écrivain à la fois)', workers: { workers: 10, jobs: 1000, claimed: claimed.length, unique, ms: Math.round(performance.now() - t0), errors }, pass: unique === 1000 && claimed.length === 1000 };
      });
    } else r.skipLocked = await safe('skipLocked', () => skipLocked(db, d));
    await db.close();
    if (path) for (const f of ['', '-wal', '-shm']) rmSync(path + f, { force: true });
  }
  if (c.svc) down(c.svc);
  return r;
}

const only = (process.env.DBS ?? Object.keys(CANDIDATES).join(',')).split(',');
const outFile = `${ROOT}results/results.json`;
let results = { dbs: {} };
if (process.env.MERGE) { try { results = JSON.parse(readFileSync(outFile, 'utf8')); } catch {} }
results.meta = {
  date: new Date().toISOString(), node: process.version, host: `${os.cpus().length} CPU ${os.cpus()[0].model}, ${Math.round(os.totalmem() / 2 ** 30)} GiB`,
  docker: sh("docker version -f '{{.Server.Version}}'"), params: { EVENTS, DUPS, CONC, RUNS, STARTS },
  note: 'Chiffres provisoires si d\'autres charges tournaient sur la machine.',
};
mkdirSync(`${ROOT}results`, { recursive: true });
for (const k of only) {
  log(`== ${k}`);
  try { results.dbs[k] = await testDb(k); } catch (e) { log(`   FATAL ${errMsg(e)}`); results.dbs[k] = { image: CANDIDATES[k].image, fatal: errMsg(e) }; if (CANDIDATES[k].svc) { try { results.dbs[k].containerLogTail = sh(`docker logs --tail 25 poc-03-${CANDIDATES[k].svc} 2>&1`).split('\n'); } catch {} try { down(CANDIDATES[k].svc); } catch {} } }
  writeFileSync(outFile, JSON.stringify(results, null, 2));
}
log('results written to', outFile);
process.exit(0);
