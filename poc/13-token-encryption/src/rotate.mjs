// Rotation de clé : rechiffre par lots les lignes dont key_version < clé courante.
// Les anciennes clés restent dans le trousseau jusqu'à la fin : les lectures concurrentes restent valides.
// Usage CLI : AREA_TOKEN_KEYS="1:<b64>,2:<b64>" AREA_TOKEN_KEY_CURRENT=2 PG_URL=... node src/rotate.mjs
import pg from 'pg';
import { ciphers, encrypt, decrypt, keyringFromEnv } from './envelope.mjs';

export async function rotate(db, cipher, keyring, { batchSize = 500 } = {}) {
  let rotated = 0, batches = 0;
  for (;;) {
    await db.query('BEGIN');
    try {
      // SKIP LOCKED : plusieurs instances peuvent tourner en parallèle sans se bloquer
      const { rows } = await db.query(
        'SELECT id, token_enc, key_version FROM oauth_tokens WHERE key_version < $1 ORDER BY id LIMIT $2 FOR UPDATE SKIP LOCKED',
        [keyring.current, batchSize]);
      if (rows.length === 0) { await db.query('COMMIT'); break; }
      const ids = [], encs = [];
      for (const r of rows) {
        const id = Number(r.id);
        ids.push(id);
        encs.push(encrypt(cipher, keyring, decrypt(cipher, keyring, r.token_enc, id), id));
      }
      await db.query(
        'UPDATE oauth_tokens o SET token_enc = u.e, key_version = $3 FROM unnest($1::bigint[], $2::bytea[]) AS u(i, e) WHERE o.id = u.i',
        [ids, encs, keyring.current]);
      await db.query('COMMIT');
      rotated += rows.length; batches++;
    } catch (e) {
      await db.query('ROLLBACK');
      throw e;
    }
  }
  return { rotated, batches };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = new pg.Client({ connectionString: process.env.PG_URL });
  await db.connect();
  const stats = await rotate(db, ciphers['aes-256-gcm (node:crypto)'], keyringFromEnv());
  console.log(JSON.stringify(stats)); // compte uniquement, jamais de jeton
  await db.end();
}
