// Expériences sans base : aller-retour, altération exhaustive d'un octet, échange de lignes, débit.
import crypto from 'node:crypto';
import { ciphers, encrypt, decrypt, regions } from './envelope.mjs';

export const testKeyring = () => ({ keys: new Map([[1, crypto.randomBytes(32)]]), current: 1 });
export const fakeToken = (len = 256) => ('ya29.' + crypto.randomBytes(len).toString('base64url')).slice(0, len);

export function tamperAll(cipher, keyring, token, rowId = 1) {
  const env = encrypt(cipher, keyring, token, rowId);
  const regionOf = regions(cipher, env);
  const stats = {};
  for (let i = 0; i < env.length; i++) {
    const r = regionOf(i);
    stats[r] ??= { bytes: 0, detected: 0, silentlyCorrupted: 0 };
    stats[r].bytes++;
    const bad = Buffer.from(env);
    bad[i] ^= 0x01;
    try {
      const pt = decrypt(cipher, keyring, bad, rowId);
      if (pt !== token) stats[r].silentlyCorrupted++;
    } catch {
      stats[r].detected++;
    }
  }
  return { envelopeBytes: env.length, regions: stats };
}

export function swapRows(cipher, keyring) {
  const a = encrypt(cipher, keyring, 'token-of-alice', 1);
  encrypt(cipher, keyring, 'token-of-bob', 2);
  try {
    const pt = decrypt(cipher, keyring, a, 2); // chiffré de la ligne 1 recopié dans la ligne 2
    return { detected: false, decryptedAs: pt };
  } catch (e) {
    return { detected: true, error: e.message };
  }
}

function opsPerSec(fn, ms) {
  for (let i = 0; i < 500; i++) fn();
  let n = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < ms) { for (let i = 0; i < 200; i++) fn(); n += 200; }
  return Math.round(n / ((performance.now() - t0) / 1000));
}

export function runLocal({ benchMs = 1000 } = {}) {
  const out = [];
  for (const [name, cipher] of Object.entries(ciphers)) {
    const kr = testKeyring();
    const token = fakeToken(256);
    const env = encrypt(cipher, kr, token, 7);
    out.push({
      cipher: name,
      roundTrip: decrypt(cipher, kr, env, 7) === token,
      envelopeOverheadBytes: env.length - Buffer.byteLength(token),
      tamper: tamperAll(cipher, kr, token),
      swapBetweenRows: swapRows(cipher, kr),
      encryptOpsPerSec: opsPerSec(() => encrypt(cipher, kr, token, 7), benchMs),
      decryptOpsPerSec: opsPerSec(() => decrypt(cipher, kr, env, 7), benchMs),
    });
  }
  return { tokenBytes: 256, benchMs, node: process.version, openssl: process.versions.openssl, results: out };
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(runLocal({ benchMs: Number(process.env.BENCH_MS ?? 1000) }), null, 2));
