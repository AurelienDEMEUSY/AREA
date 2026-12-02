// Enveloppe de jeton chiffré : [format=1][key_version uint16 BE][nonce][ciphertext||tag]
// AAD = "area:oauth_token:<rowId>" || en-tête (3 octets) : lie le chiffré à sa ligne ET à sa version de clé.
import crypto from 'node:crypto';
import sodium from 'sodium-native';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';

const FORMAT = 1;
const HEADER = 3;

export const ciphers = {
  'aes-256-gcm (node:crypto)': {
    nonceLen: 12,
    seal(key, nonce, pt, aad) {
      const c = crypto.createCipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 });
      c.setAAD(aad);
      return Buffer.concat([c.update(pt), c.final(), c.getAuthTag()]);
    },
    open(key, nonce, sealed, aad) {
      if (sealed.length < 16) throw new Error('truncated');
      const d = crypto.createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 });
      d.setAAD(aad);
      d.setAuthTag(sealed.subarray(sealed.length - 16));
      return Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]);
    },
  },
  'xchacha20-poly1305 (sodium-native)': {
    nonceLen: sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES,
    seal(key, nonce, pt, aad) {
      const out = Buffer.alloc(pt.length + sodium.crypto_aead_xchacha20poly1305_ietf_ABYTES);
      sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(out, pt, aad, null, nonce, key);
      return out;
    },
    open(key, nonce, sealed, aad) {
      if (sealed.length < sodium.crypto_aead_xchacha20poly1305_ietf_ABYTES) throw new Error('truncated');
      const out = Buffer.alloc(sealed.length - sodium.crypto_aead_xchacha20poly1305_ietf_ABYTES);
      sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(out, null, sealed, aad, nonce, key); // lève si invalide
      return out;
    },
  },
  'xchacha20-poly1305 (@noble/ciphers)': {
    nonceLen: 24,
    seal: (key, nonce, pt, aad) => Buffer.from(xchacha20poly1305(key, nonce, aad).encrypt(pt)),
    open: (key, nonce, sealed, aad) => Buffer.from(xchacha20poly1305(key, nonce, aad).decrypt(sealed)),
  },
  // Contrôle négatif : chiffrement sans authentification, l'AAD est ignorée.
  'aes-256-cbc sans MAC (contrôle négatif)': {
    nonceLen: 16,
    seal(key, iv, pt) {
      const c = crypto.createCipheriv('aes-256-cbc', key, iv);
      return Buffer.concat([c.update(pt), c.final()]);
    },
    open(key, iv, ct) {
      const d = crypto.createDecipheriv('aes-256-cbc', key, iv);
      return Buffer.concat([d.update(ct), d.final()]);
    },
  },
};

/**
 * Trousseau lu depuis l'environnement (jamais depuis le dépôt ni la base) :
 *   AREA_TOKEN_KEYS="1:<base64 32 octets>,2:<base64 32 octets>"   AREA_TOKEN_KEY_CURRENT=2
 */
export function keyringFromEnv(env = process.env) {
  const keys = new Map();
  for (const part of (env.AREA_TOKEN_KEYS ?? '').split(',').filter(Boolean)) {
    const [v, b64] = part.split(':');
    const key = Buffer.from(b64, 'base64');
    if (key.length !== 32) throw new Error(`key v${v}: expected 32 bytes`);
    keys.set(Number(v), key);
  }
  const current = Number(env.AREA_TOKEN_KEY_CURRENT);
  if (!keys.has(current)) throw new Error('AREA_TOKEN_KEY_CURRENT absent du trousseau');
  return { keys, current };
}

const aadFor = (rowId, header) => Buffer.concat([Buffer.from(`area:oauth_token:${rowId}`), header]);

export function encrypt(cipher, keyring, plaintext, rowId, version = keyring.current) {
  const header = Buffer.from([FORMAT, version >> 8, version & 0xff]);
  const nonce = crypto.randomBytes(cipher.nonceLen);
  const sealed = cipher.seal(keyring.keys.get(version), nonce, Buffer.from(plaintext, 'utf8'), aadFor(rowId, header));
  return Buffer.concat([header, nonce, sealed]);
}

export const versionOf = (envelope) => (envelope[1] << 8) | envelope[2];

export function decrypt(cipher, keyring, envelope, rowId) {
  if (envelope.length < HEADER + cipher.nonceLen || envelope[0] !== FORMAT) throw new Error('bad envelope');
  const version = versionOf(envelope);
  const key = keyring.keys.get(version);
  if (!key) throw new Error(`unknown key version ${version}`);
  const header = envelope.subarray(0, HEADER);
  const nonce = envelope.subarray(HEADER, HEADER + cipher.nonceLen);
  return cipher.open(key, nonce, envelope.subarray(HEADER + cipher.nonceLen), aadFor(rowId, header)).toString('utf8');
}

/** Zones de l'enveloppe, pour classer les octets altérés. */
export function regions(cipher, envelope) {
  const n = HEADER + cipher.nonceLen;
  const tagLen = cipher === ciphers['aes-256-cbc sans MAC (contrôle négatif)'] ? 0 : 16;
  return (i) => (i < HEADER ? 'en-tête' : i < n ? 'nonce/IV' : i < envelope.length - tagLen ? 'chiffré' : 'tag');
}
