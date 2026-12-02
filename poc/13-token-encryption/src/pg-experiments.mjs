// Expériences PostgreSQL 18 (conteneur poc-13-pg, log_statement=all) :
// pgcrypto (aller-retour, altération, échange, clé dans les journaux ?), rotation de clé, run complet + grep des journaux.
import crypto from 'node:crypto';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import pg from 'pg';
import { ciphers, encrypt, decrypt, versionOf } from './envelope.mjs';
import { rotate } from './rotate.mjs';

const CONTAINER = process.env.PG_CONTAINER ?? 'poc-13-pg';
const ADMIN_URL = process.env.PG_URL ?? 'postgres://postgres:poc@127.0.0.1:46030/postgres';
const API_PORT = Number(process.env.API_PORT ?? 46031);
const GCM = ciphers['aes-256-gcm (node:crypto)'];
const LOG_DIR = new URL('../results/logs/', import.meta.url);

const dockerLogs = () => {
  const r = spawnSync('docker', ['logs', CONTAINER], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  return r.stdout + r.stderr;
};
const between = (text, start, end) => text.slice(text.indexOf(start), text.lastIndexOf(end) + end.length);
const grep = (text, needle) => text.split('\n').filter((l) => l.includes(needle));
const redactLine = (l, secret) => l.replaceAll(secret, `${secret.slice(0, 10)}…[${secret.length} car.]`).slice(0, 220);

// ---------------------------------------------------------------- pgcrypto
async function pgcrypto(db) {
  await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS pg_stat_statements; SELECT pg_stat_statements_reset()');
  await db.query('DROP TABLE IF EXISTS pgc_tokens; CREATE TABLE pgc_tokens (id int PRIMARY KEY, token_enc bytea NOT NULL)');
  const keyParam = 'PGKEY-PARAM-' + crypto.randomBytes(8).toString('hex');
  const keyLiteral = 'PGKEY-LITERAL-' + crypto.randomBytes(8).toString('hex');
  const token = 'ya29.' + crypto.randomBytes(48).toString('base64url');

  // 1) requête paramétrée (bonne pratique côté client)
  await db.query("INSERT INTO pgc_tokens VALUES (1, pgp_sym_encrypt($1, $2, 'cipher-algo=aes256')), (2, pgp_sym_encrypt($3, $2, 'cipher-algo=aes256'))", [token, keyParam, 'token-of-bob']);
  const rt = (await db.query('SELECT pgp_sym_decrypt(token_enc, $1) AS t FROM pgc_tokens WHERE id = 1', [keyParam])).rows[0].t;
  // 2) clé en littéral (psql, migration, concaténation)
  await db.query(`SELECT pgp_sym_decrypt(pgp_sym_encrypt('x', '${keyLiteral}'), '${keyLiteral}')`);

  // altération d'un octet, position par position
  const enc = (await db.query('SELECT token_enc FROM pgc_tokens WHERE id = 1')).rows[0].token_enc;
  let detected = 0, silent = 0;
  for (let i = 0; i < enc.length; i++) {
    const bad = Buffer.from(enc); bad[i] ^= 0x01;
    try {
      const t = (await db.query('SELECT pgp_sym_decrypt($1::bytea, $2) AS t', [bad, keyParam])).rows[0].t;
      if (t !== token) silent++;
    } catch { detected++; }
  }
  // échange de lignes : le chiffré de la ligne 1 recopié dans la ligne 2
  await db.query('UPDATE pgc_tokens SET token_enc = (SELECT token_enc FROM pgc_tokens WHERE id = 1) WHERE id = 2');
  let swap;
  try {
    const t = (await db.query('SELECT pgp_sym_decrypt(token_enc, $1) AS t FROM pgc_tokens WHERE id = 2', [keyParam])).rows[0].t;
    swap = { detected: false, row2DecryptsTo: t === token ? 'jeton de la ligne 1' : 'autre' };
  } catch (e) { swap = { detected: true, error: e.message }; }

  // débit : côté serveur (lot) et aller-retour client par ligne
  const N = 300;
  let t0 = performance.now();
  await db.query("SELECT count(pgp_sym_encrypt($1, $2, 'cipher-algo=aes256')) FROM generate_series(1, $3)", [token, keyParam, N]);
  const serverEncryptOps = Math.round(N / ((performance.now() - t0) / 1000));
  t0 = performance.now();
  // CASE dépendant de g : empêche le repliement de constante (pgp_sym_decrypt est IMMUTABLE)
  await db.query('SELECT count(pgp_sym_decrypt(CASE WHEN g > 0 THEN $1::bytea END, $2)) FROM generate_series(1, $3) g', [enc, keyParam, N]);
  const serverDecryptOps = Math.round(N / ((performance.now() - t0) / 1000));
  t0 = performance.now();
  for (let i = 0; i < 200; i++) await db.query('SELECT pgp_sym_decrypt($1::bytea, $2)', [enc, keyParam]);
  const clientRoundTripDecryptOps = Math.round(200 / ((performance.now() - t0) / 1000));

  await new Promise((r) => setTimeout(r, 500)); // laisse le journal se vider
  const logs = dockerLogs();
  const pss = (await db.query("SELECT query FROM pg_stat_statements WHERE query ILIKE '%pgp_sym%'")).rows.map((r) => r.query);
  return {
    roundTrip: rt === token,
    tamper: { bytes: enc.length, detected, silentlyCorrupted: silent, acceptedUnchanged: enc.length - detected - silent },
    swapBetweenRows: swap,
    keyInServerLog: {
      parameterizedKeyLines: grep(logs, keyParam).length,
      literalKeyLines: grep(logs, keyLiteral).length,
      tokenPlaintextLines: grep(logs, token).length,
      examples: [...grep(logs, keyParam).slice(0, 1).map((l) => redactLine(redactLine(l, keyParam), token)), ...grep(logs, keyLiteral).slice(0, 1).map((l) => redactLine(l, keyLiteral))],
    },
    keyInPgStatStatements: {
      parameterized: pss.some((q) => q.includes(keyParam)),
      literal: pss.some((q) => q.includes(keyLiteral)),
      sample: pss.slice(0, 3).map((q) => q.slice(0, 160)),
    },
    throughput: { serverEncryptOpsPerSec: serverEncryptOps, serverDecryptOpsPerSec: serverDecryptOps, clientRoundTripDecryptOpsPerSec: clientRoundTripDecryptOps },
  };
}

// ---------------------------------------------------------------- rotation
async function rotation(db) {
  const k1 = crypto.randomBytes(32), k2 = crypto.randomBytes(32);
  const krV1 = { keys: new Map([[1, k1]]), current: 1 };
  const krBoth = { keys: new Map([[1, k1], [2, k2]]), current: 2 };
  const krV2only = { keys: new Map([[2, k2]]), current: 2 };
  await db.query('DROP TABLE IF EXISTS oauth_tokens; CREATE TABLE oauth_tokens (id bigint PRIMARY KEY, token_enc bytea NOT NULL, key_version smallint NOT NULL)');
  const N = 5000;
  const plain = new Map();
  for (let start = 1; start <= N; start += 500) {
    const ids = [], encs = [];
    for (let id = start; id < start + 500; id++) {
      const t = 'ya29.' + crypto.randomBytes(30).toString('base64url');
      plain.set(id, t); ids.push(id); encs.push(encrypt(GCM, krV1, t, id));
    }
    await db.query('INSERT INTO oauth_tokens SELECT i, e, 1 FROM unnest($1::bigint[], $2::bytea[]) AS u(i, e)', [ids, encs]);
  }
  const before = (await db.query('SELECT key_version, count(*)::int AS n FROM oauth_tokens GROUP BY 1 ORDER BY 1')).rows;

  // Ce qui arrive si l'on retire v1 trop tôt
  const sample = (await db.query('SELECT id, token_enc FROM oauth_tokens WHERE id = 1')).rows[0];
  let v1WithoutKey;
  try { decrypt(GCM, krV2only, sample.token_enc, 1); v1WithoutKey = 'lisible'; } catch (e) { v1WithoutKey = `illisible : ${e.message}`; }

  // Lecteur concurrent (le worker de hooks) + écrivain (nouveaux jetons en v2) pendant la migration
  const reader = new pg.Pool({ connectionString: ADMIN_URL, max: 2 });
  let reads = 0, readFailures = 0, writes = 0, stop = false;
  const readerLoop = (async () => {
    while (!stop) {
      const id = 1 + Math.floor(Math.random() * N);
      const r = (await reader.query('SELECT token_enc FROM oauth_tokens WHERE id = $1', [id])).rows[0];
      try { if (decrypt(GCM, krBoth, r.token_enc, id) !== plain.get(id)) readFailures++; } catch { readFailures++; }
      reads++;
    }
  })();
  const writerLoop = (async () => {
    let id = N + 1;
    while (!stop) {
      const t = 'ya29.' + crypto.randomBytes(30).toString('base64url');
      plain.set(id, t);
      await reader.query('INSERT INTO oauth_tokens VALUES ($1, $2, 2)', [id, encrypt(GCM, krBoth, t, id)]);
      id++; writes++;
      await new Promise((r) => setTimeout(r, 2));
    }
  })();
  const t0 = performance.now();
  const stats = await rotate(db, GCM, krBoth, { batchSize: 250 });
  const rotationMs = Math.round(performance.now() - t0);
  stop = true;
  await Promise.all([readerLoop, writerLoop]);
  await reader.end();

  const after = (await db.query('SELECT key_version, count(*)::int AS n FROM oauth_tokens GROUP BY 1 ORDER BY 1')).rows;
  let finalFailures = 0;
  const all = (await db.query('SELECT id, token_enc FROM oauth_tokens')).rows;
  for (const r of all) {
    try { if (decrypt(GCM, krV2only, r.token_enc, Number(r.id)) !== plain.get(Number(r.id))) finalFailures++; } catch { finalFailures++; }
  }
  return {
    rows: N, before, after, rotated: stats.rotated, batches: stats.batches, rotationMs,
    duringMigration: { reads, readFailures, concurrentInsertsV2: writes },
    v1RowWithKeyringV2Only_beforeRotation: v1WithoutKey,
    afterRotation_keyringV2Only: { rowsChecked: all.length, failures: finalFailures },
    headerVersionOfRow1After: versionOf(all.find((r) => Number(r.id) === 1).token_enc),
  };
}

// ---------------------------------------------------------------- dump avant/après + run complet
async function dumpBeforeAfter(db) {
  const tokens = [1, 2, 3].map(() => 'ya29.' + crypto.randomBytes(30).toString('base64url'));
  const kr = { keys: new Map([[1, crypto.randomBytes(32)]]), current: 1 };
  await db.query('DROP TABLE IF EXISTS dump_plain, dump_enc; CREATE TABLE dump_plain (id int, access_token text); CREATE TABLE dump_enc (id int, token_enc bytea)');
  for (const [i, t] of tokens.entries()) {
    await db.query('INSERT INTO dump_plain VALUES ($1, $2)', [i, t]);
    await db.query('INSERT INTO dump_enc VALUES ($1, $2)', [i, encrypt(GCM, kr, t, i)]);
  }
  const dump = (t) => spawnSync('docker', ['exec', CONTAINER, 'pg_dump', '-U', 'postgres', '--data-only', '-t', t, 'postgres'], { encoding: 'utf8' }).stdout;
  const plainDump = dump('dump_plain'), encDump = dump('dump_enc');
  const excerpt = encDump.split('\n').find((l) => l.startsWith('0\t')) ?? '';
  return {
    plaintextTable: { tokensFoundInDump: tokens.filter((t) => plainDump.includes(t)).length, of: tokens.length },
    encryptedTable: { tokensFoundInDump: tokens.filter((t) => encDump.includes(t)).length, of: tokens.length, rowExcerpt: excerpt.slice(0, 90) + '…' },
  };
}

function makeLogger(lines, mode) {
  const SENSITIVE = /token|authorization|secret|password|enc/i;
  const redact = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, SENSITIVE.test(k) ? '[REDACTED]' : v]));
  return (msg, fields = {}) => lines.push(JSON.stringify({ t: new Date().toISOString(), msg, ...(mode === 'naive' ? fields : redact(fields)) }));
}

async function fullRun(mode) {
  // mode : 'naive' (contrôle : journalisation brute), 'default' (journaux expurgés, PG par défaut), 'hardened' (+ log_parameter_max_length=0)
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'area_app') THEN CREATE ROLE area_app LOGIN PASSWORD 'poc'; END IF; END $$`);
  await admin.query(`ALTER ROLE area_app ${mode === 'hardened' ? 'SET log_parameter_max_length = 0' : 'RESET log_parameter_max_length'}`);
  await admin.query('DROP TABLE IF EXISTS run_tokens; CREATE TABLE run_tokens (id serial PRIMARY KEY, user_id int, provider text, token_enc bytea, key_version smallint); GRANT ALL ON run_tokens TO area_app; GRANT USAGE ON SEQUENCE run_tokens_id_seq TO area_app');
  const marker = `FULLRUN-${mode}-${crypto.randomBytes(4).toString('hex')}`;
  await admin.query(`SELECT '${marker}-START'`);

  const kr = { keys: new Map([[1, crypto.randomBytes(32)], [2, crypto.randomBytes(32)]]), current: 2 };
  const lines = [];
  const log = makeLogger(lines, mode);
  const issued = new Set();
  // Fournisseur OAuth + API tierce simulés
  const server = http.createServer((req, res) => {
    if (req.url === '/token') {
      const t = 'ya29.' + crypto.randomBytes(40).toString('base64url');
      issued.add(t);
      log('provider issued token', { path: req.url, access_token: t });
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify({ access_token: t, token_type: 'Bearer', expires_in: 3600 }));
    }
    const bearer = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    log('api request', { path: req.url, authorization: req.headers.authorization, ok: issued.has(bearer) });
    res.statusCode = issued.has(bearer) ? 200 : 401;
    res.end(JSON.stringify({ ok: issued.has(bearer) }));
  });
  await new Promise((r) => server.listen(API_PORT, '127.0.0.1', r));
  const app = new pg.Pool({ connectionString: ADMIN_URL.replace('postgres:poc@', 'area_app:poc@'), max: 2 });
  const envelopes = [];
  let apiOk = 0;
  try {
    // 1) callback OAuth : échange du code, stockage chiffré
    for (let user = 1; user <= 5; user++) {
      const tok = await (await fetch(`http://127.0.0.1:${API_PORT}/token`, { method: 'POST' })).json();
      const { rows } = await app.query("INSERT INTO run_tokens (user_id, provider, token_enc, key_version) VALUES ($1, 'google', '\\x00', $2) RETURNING id", [user, kr.current]);
      const env = encrypt(GCM, kr, tok.access_token, rows[0].id);
      envelopes.push(env);
      await app.query('UPDATE run_tokens SET token_enc = $1 WHERE id = $2', [env, rows[0].id]);
      log('oauth callback stored token', { user, provider: 'google', row: rows[0].id, access_token: tok.access_token, token_enc: env.toString('base64') });
    }
    // 2) worker de hooks : lecture, déchiffrement, appel de l'API
    const { rows } = await app.query('SELECT id, user_id, token_enc FROM run_tokens ORDER BY id');
    for (const r of rows) {
      const t = decrypt(GCM, kr, r.token_enc, r.id);
      const res = await fetch(`http://127.0.0.1:${API_PORT}/gmail/v1/users/me/messages`, { headers: { authorization: `Bearer ${t}` } });
      if (res.ok) apiOk++;
      log('hook polled', { user: r.user_id, status: res.status, token: t });
    }
  } finally {
    await app.end();
    server.close();
  }
  await admin.query(`SELECT '${marker}-END'`);
  await admin.end();
  await new Promise((r) => setTimeout(r, 500));

  mkdirSync(LOG_DIR, { recursive: true });
  const appLog = lines.join('\n');
  const pgLog = between(dockerLogs(), `${marker}-START`, `${marker}-END`);
  writeFileSync(new URL(`fullrun-${mode}.app.log`, LOG_DIR), appLog + '\n');
  writeFileSync(new URL(`fullrun-${mode}.postgres.log`, LOG_DIR), pgLog + '\n');
  const needles = {
    clair: [...issued],
    'chiffré (hex bytea)': envelopes.map((e) => e.toString('hex')),
    'chiffré (base64)': envelopes.map((e) => e.toString('base64')),
  };
  const count = (text) => Object.fromEntries(Object.entries(needles).map(([k, arr]) => [k, text.split('\n').filter((l) => arr.some((n) => l.includes(n))).length]));
  const firstHit = (text) => {
    const l = text.split('\n').find((x) => Object.values(needles).flat().some((n) => x.includes(n)));
    if (!l) return null;
    let s = l;
    for (const n of Object.values(needles).flat()) s = s.replaceAll(n, `${n.slice(0, 12)}…`);
    return s.slice(0, 220);
  };
  return {
    mode, tokensIssued: issued.size, apiCallsOk: apiOk,
    appLog: { lines: lines.length, hits: count(appLog), example: firstHit(appLog) },
    postgresLog: { lines: pgLog.split('\n').length, hits: count(pgLog), example: firstHit(pgLog) },
  };
}

export async function runPg() {
  const db = new pg.Client({ connectionString: ADMIN_URL });
  await db.connect();
  const server = (await db.query("SELECT version() AS v, current_setting('log_statement') AS ls, current_setting('log_parameter_max_length') AS lpml")).rows[0];
  const out = { postgres: server.v, log_statement: server.ls, log_parameter_max_length_default: server.lpml };
  out.pgcrypto = await pgcrypto(db);
  out.rotation = await rotation(db);
  out.dump = await dumpBeforeAfter(db);
  await db.end();
  out.fullRun = [];
  for (const mode of ['naive', 'default', 'hardened']) out.fullRun.push(await fullRun(mode));
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(await runPg(), null, 2));
