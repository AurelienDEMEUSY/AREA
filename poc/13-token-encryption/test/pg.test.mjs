// Nécessite PG_URL (lancé par run.sh avec le conteneur poc-13-pg), sinon ignoré.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import pg from 'pg';
import { ciphers, encrypt, decrypt } from '../src/envelope.mjs';
import { rotate } from '../src/rotate.mjs';

const url = process.env.PG_URL;
const GCM = ciphers['aes-256-gcm (node:crypto)'];

test('rotation v1 -> v2 : toutes les lignes rechiffrées, lisibles avec v2 seule, idempotente', { skip: !url && 'PG_URL absent' }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const k1 = crypto.randomBytes(32), k2 = crypto.randomBytes(32);
    const v1 = { keys: new Map([[1, k1]]), current: 1 };
    const both = { keys: new Map([[1, k1], [2, k2]]), current: 2 };
    await db.query('DROP TABLE IF EXISTS oauth_tokens; CREATE TABLE oauth_tokens (id bigint PRIMARY KEY, token_enc bytea NOT NULL, key_version smallint NOT NULL)');
    for (let id = 1; id <= 300; id++) await db.query('INSERT INTO oauth_tokens VALUES ($1, $2, 1)', [id, encrypt(GCM, v1, `tok-${id}`, id)]);
    assert.deepEqual(await rotate(db, GCM, both, { batchSize: 64 }), { rotated: 300, batches: 5 });
    assert.deepEqual(await rotate(db, GCM, both), { rotated: 0, batches: 0 });
    const v2only = { keys: new Map([[2, k2]]), current: 2 };
    for (const r of (await db.query('SELECT id, token_enc, key_version FROM oauth_tokens')).rows) {
      assert.equal(r.key_version, 2);
      assert.equal(decrypt(GCM, v2only, r.token_enc, Number(r.id)), `tok-${r.id}`);
    }
  } finally {
    await db.end();
  }
});

test('pgcrypto : la clé passée en paramètre apparaît dans le journal (log_statement=all)', { skip: !url && 'PG_URL absent' }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const key = 'TESTKEY-' + crypto.randomBytes(6).toString('hex');
  await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await db.query('SELECT pgp_sym_encrypt($1, $2)', ['t', key]);
  await db.end();
  await new Promise((r) => setTimeout(r, 300));
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('docker', ['logs', process.env.PG_CONTAINER ?? 'poc-13-pg'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  assert.ok((r.stdout + r.stderr).includes(key));
});
