// Couche SQL commune : un "driver" (pg, mysql2, node:sqlite) + un "dialecte" (DDL, dédup, JSON, SKIP LOCKED).
import pg from 'pg';
import mysql from 'mysql2/promise';
import { DatabaseSync } from 'node:sqlite';

const toPg = (sql) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };

// ---------- drivers : exposent q(sql, params) -> {rows, affected, insertId}, conn(), close() ----------
export async function openPg(cfg, max = 100) {
  const pools = [];
  const mk = () => { const p = new pg.Pool({ ...cfg, max }); pools.push(p); return p; };
  const pool = mk();
  const wrap = (c) => async (sql, params = []) => { const r = await c.query(toPg(sql), params); return { rows: r.rows ?? [], affected: r.rowCount }; };
  return {
    q: wrap(pool),
    async conn() { const c = await pool.connect(); return { q: wrap(c), release: () => c.release() }; },
    async close() { await Promise.all(pools.map((p) => p.end())); },
  };
}

export async function openMysql(cfg, max = 100) {
  const pools = [];
  const mk = (extra = {}) => { const p = mysql.createPool({ ...cfg, connectionLimit: max, ...extra }); pools.push(p); return p; };
  const wrap = (c) => async (sql, params = []) => {
    const [res] = await c.query(sql, params);
    return Array.isArray(res) ? { rows: res, affected: res.length } : { rows: [], affected: res.affectedRows, insertId: res.insertId };
  };
  const pool = mk();
  return {
    q: wrap(pool),
    pool: (extra) => ({ q: wrap(mk(extra)) }),
    async conn() { const c = await pool.getConnection(); return { q: wrap(c), release: () => c.release() }; },
    async close() { await Promise.all(pools.map((p) => p.end())); },
  };
}

export function sqliteOpen(path, { foreignKeys = true } = {}) {
  const d = new DatabaseSync(path);
  d.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;');
  d.exec(`PRAGMA foreign_keys=${foreignKeys ? 'ON' : 'OFF'};`);
  return d;
}

export async function openSqlite(path, opts) {
  const d = sqliteOpen(path, opts);
  const q = async (sql, params = []) => {
    const st = d.prepare(sql);
    if (/^\s*(select|explain|pragma|with)/i.test(sql) || /returning/i.test(sql)) { const rows = st.all(...params); return { rows, affected: rows.length }; }
    const r = st.run(...params); return { rows: [], affected: Number(r.changes), insertId: Number(r.lastInsertRowid) };
  };
  return { q, raw: d, async conn() { return { q, release() {} }; }, async close() { d.close(); } };
}

// ---------- dialectes ----------
// FK déclarées au niveau table : MySQL 8.4 ignore silencieusement les REFERENCES "inline" sur une colonne.
const fk = (col, ref) => `, FOREIGN KEY (${col}) REFERENCES ${ref}(id) ON DELETE CASCADE`;
const schema = (t) => [
  `CREATE TABLE users(id ${t.id}, email ${t.str} NOT NULL UNIQUE)`,
  `CREATE TABLE oauth_tokens(id ${t.id}, user_id ${t.big} NOT NULL, provider ${t.str} NOT NULL, enc_token ${t.blob} NOT NULL${fk('user_id', 'users')})`,
  `CREATE TABLE workflows(id ${t.id}, user_id ${t.big} NOT NULL, name ${t.str} NOT NULL${fk('user_id', 'users')})`,
  `CREATE TABLE nodes(id ${t.id}, workflow_id ${t.big} NOT NULL, kind ${t.str} NOT NULL, config ${t.json} NOT NULL${fk('workflow_id', 'workflows')})`,
  `CREATE TABLE hook_events(id ${t.id}, workflow_id ${t.big} NULL, dedup_key ${t.str} NOT NULL UNIQUE${fk('workflow_id', 'workflows')})`,
  `CREATE TABLE executions(id ${t.id}, workflow_id ${t.big} NOT NULL, event_id ${t.big} NULL, status ${t.str} NOT NULL${fk('workflow_id', 'workflows')}${fk('event_id', 'hook_events')})`,
  `CREATE TABLE jobs(id ${t.id}, status ${t.str} NOT NULL, payload ${t.str} NOT NULL, worker INT NULL)`,
  ...(t.fkIndexes ? ['oauth_tokens(user_id)', 'workflows(user_id)', 'nodes(workflow_id)', 'hook_events(workflow_id)', 'executions(workflow_id)', 'executions(event_id)']
    .map((c, i) => `CREATE INDEX fk_idx_${i} ON ${c}`) : []),
  `CREATE INDEX jobs_status ON jobs(status, id)`,
];
const TABLES = ['jobs', 'executions', 'hook_events', 'nodes', 'workflows', 'oauth_tokens', 'users', 'ddl_probe'];

const SKIP_LOCKED = `SELECT id FROM jobs WHERE status = 'ready' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`;

const pgLike = (crdb) => ({
  drop: [`DROP TABLE IF EXISTS ${TABLES.join(', ')} CASCADE`],
  schema: schema({ id: crdb ? 'INT8 PRIMARY KEY DEFAULT unique_rowid()' : 'BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY', big: 'BIGINT', str: 'TEXT', blob: 'BYTEA', json: 'JSONB', fkIndexes: true }),
  truncate: (t) => `TRUNCATE ${t} CASCADE`,
  begin: 'BEGIN',
  insertReturningId: (sql) => `${sql} RETURNING id`,
  dedup: {
    on_conflict_do_nothing_returning: (db) => async (k) => (await db.q('INSERT INTO hook_events(dedup_key) VALUES (?) ON CONFLICT (dedup_key) DO NOTHING RETURNING id', [k])).rows.length === 1,
  },
  json: {
    index: [crdb ? 'CREATE INVERTED INDEX nodes_cfg_idx ON nodes (config)' : 'CREATE INDEX nodes_cfg_idx ON nodes USING GIN (config jsonb_path_ops)', 'ANALYZE nodes'],
    queries: { containment: { sql: 'SELECT id FROM nodes WHERE config @> ?::jsonb', param: (repo) => JSON.stringify({ trigger: { repo } }) } },
    explain: (sql, p) => `EXPLAIN ${sql.replace('?', `'${p}'`)}`,
  },
  skipLocked: SKIP_LOCKED,
  ddlProbe: ['CREATE TABLE ddl_probe(id INT PRIMARY KEY)', 'ALTER TABLE ddl_probe ADD COLUMN note TEXT', 'SELECT * FROM table_that_does_not_exist'],
});

const mysqlLike = (maria) => ({
  drop: ['SET FOREIGN_KEY_CHECKS=0', ...TABLES.map((t) => `DROP TABLE IF EXISTS ${t}`), 'SET FOREIGN_KEY_CHECKS=1'],
  schema: schema({ id: 'BIGINT AUTO_INCREMENT PRIMARY KEY', big: 'BIGINT', str: 'VARCHAR(191)', blob: 'VARBINARY(512)', json: 'JSON', fkIndexes: false }),
  truncate: (t) => `DELETE FROM ${t}`, // TRUNCATE interdit sur une table référencée par une FK
  begin: 'START TRANSACTION',
  insertReturningId: null, // insertId
  dedup: {
    insert_ignore: (db) => async (k) => (await db.q('INSERT IGNORE INTO hook_events(dedup_key) VALUES (?)', [k])).affected === 1,
    // mysql2 active CLIENT_FOUND_ROWS par défaut : un doublon "inchangé" renvoie affectedRows=1 comme une insertion.
    odku_default_flags: (db) => async (k) => (await db.q('INSERT INTO hook_events(dedup_key) VALUES (?) ON DUPLICATE KEY UPDATE id = id', [k])).affected === 1,
    odku_no_found_rows: (db) => { const p = db.pool({ flags: ['-FOUND_ROWS'] }); return async (k) => (await p.q('INSERT INTO hook_events(dedup_key) VALUES (?) ON DUPLICATE KEY UPDATE id = id', [k])).affected === 1; },
    ...(maria ? { insert_ignore_returning: (db) => async (k) => (await db.q('INSERT IGNORE INTO hook_events(dedup_key) VALUES (?) RETURNING id', [k])).rows.length === 1 } : {}),
  },
  json: {
    index: [
      maria
        ? "ALTER TABLE nodes ADD COLUMN trigger_repo VARCHAR(191) AS (JSON_VALUE(config, '$.trigger.repo')) VIRTUAL, ADD INDEX nodes_repo_idx (trigger_repo)"
        : "ALTER TABLE nodes ADD COLUMN trigger_repo VARCHAR(191) GENERATED ALWAYS AS (config->>'$.trigger.repo') VIRTUAL, ADD INDEX nodes_repo_idx (trigger_repo)",
      'ANALYZE TABLE nodes',
    ],
    queries: {
      generated_column: { sql: 'SELECT id FROM nodes WHERE trigger_repo = ?', param: (r) => r },
      json_expression: { sql: maria ? "SELECT id FROM nodes WHERE JSON_VALUE(config, '$.trigger.repo') = ?" : "SELECT id FROM nodes WHERE config->>'$.trigger.repo' = ?", param: (r) => r },
    },
    explain: (sql, p) => `EXPLAIN ${sql.replace('?', `'${p}'`)}`,
  },
  skipLocked: SKIP_LOCKED,
  ddlProbe: ['CREATE TABLE ddl_probe(id INT PRIMARY KEY)', 'ALTER TABLE ddl_probe ADD COLUMN note VARCHAR(50)', 'SELECT * FROM table_that_does_not_exist'],
});

const sqliteDialect = {
  drop: TABLES.map((t) => `DROP TABLE IF EXISTS ${t}`),
  schema: schema({ id: 'INTEGER PRIMARY KEY', big: 'INTEGER', str: 'TEXT', blob: 'BLOB', json: 'TEXT', fkIndexes: true }),
  truncate: (t) => `DELETE FROM ${t}`,
  begin: 'BEGIN IMMEDIATE',
  insertReturningId: (sql) => `${sql} RETURNING id`,
  dedupSql: {
    on_conflict_do_nothing_returning: { sql: 'INSERT INTO hook_events(dedup_key) VALUES (?) ON CONFLICT (dedup_key) DO NOTHING RETURNING id' },
    begin_immediate_on_conflict_returning: { sql: 'INSERT INTO hook_events(dedup_key) VALUES (?) ON CONFLICT (dedup_key) DO NOTHING RETURNING id', immediate: true },
  },
  json: {
    index: ["CREATE INDEX nodes_repo_idx ON nodes (json_extract(config, '$.trigger.repo'))", 'ANALYZE'],
    queries: { expression_index: { sql: "SELECT id FROM nodes WHERE json_extract(config, '$.trigger.repo') = ?", param: (r) => r } },
    explain: (sql, p) => `EXPLAIN QUERY PLAN ${sql.replace('?', `'${p}'`)}`,
  },
  skipLocked: SKIP_LOCKED,
  claimSql: "UPDATE jobs SET status = 'done', worker = ? WHERE id = (SELECT id FROM jobs WHERE status = 'ready' ORDER BY id LIMIT 1) RETURNING id",
  ddlProbe: ['CREATE TABLE ddl_probe(id INT PRIMARY KEY)', 'ALTER TABLE ddl_probe ADD COLUMN note TEXT', 'SELECT * FROM table_that_does_not_exist'],
};

export const dialects = { postgres: pgLike(false), cockroach: pgLike(true), mysql: mysqlLike(false), mariadb: mysqlLike(true), sqlite: sqliteDialect };
