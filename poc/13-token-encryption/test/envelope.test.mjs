import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { ciphers, encrypt, decrypt, keyringFromEnv } from '../src/envelope.mjs';
import { tamperAll, swapRows, testKeyring, fakeToken } from '../src/local-experiments.mjs';

const AEAD = Object.keys(ciphers).filter((n) => !n.includes('cbc'));
const CBC = ciphers['aes-256-cbc sans MAC (contrôle négatif)'];

test('aller-retour pour chaque chiffrement (jetons de 1 à 4096 octets, UTF-8)', () => {
  for (const c of Object.values(ciphers)) {
    const kr = testKeyring();
    for (const t of ['x', fakeToken(256), fakeToken(4096), 'jéton-🔑']) assert.equal(decrypt(c, kr, encrypt(c, kr, t, 42), 42), t);
  }
});

test('deux chiffrements du même jeton diffèrent (nonce aléatoire)', () => {
  for (const c of Object.values(ciphers)) {
    const kr = testKeyring();
    assert.notDeepEqual(encrypt(c, kr, 'same', 1), encrypt(c, kr, 'same', 1));
  }
});

test('AEAD : chaque octet altéré (en-tête, nonce, chiffré, tag) est détecté', () => {
  for (const name of AEAD) {
    const r = tamperAll(ciphers[name], testKeyring(), fakeToken(64));
    for (const [region, s] of Object.entries(r.regions)) assert.equal(s.detected, s.bytes, `${name} ${region}`);
  }
});

test('AEAD : chiffré recopié d\'une ligne à l\'autre refusé (AAD = id de ligne)', () => {
  for (const name of AEAD) assert.equal(swapRows(ciphers[name], testKeyring()).detected, true, name);
});

test('contrôle négatif CBC sans MAC : altération silencieuse et échange non détecté', () => {
  const r = tamperAll(CBC, testKeyring(), fakeToken(64));
  assert.equal(r.regions['nonce/IV'].silentlyCorrupted, 16);
  assert.ok(r.regions['chiffré'].silentlyCorrupted > 0);
  assert.equal(swapRows(CBC, testKeyring()).detected, false);
});

test('trousseau depuis l\'environnement : versions, clé courante, longueur', () => {
  const k = (n) => crypto.randomBytes(n).toString('base64');
  const kr = keyringFromEnv({ AREA_TOKEN_KEYS: `1:${k(32)},2:${k(32)}`, AREA_TOKEN_KEY_CURRENT: '2' });
  assert.deepEqual([...kr.keys.keys()], [1, 2]);
  assert.throws(() => keyringFromEnv({ AREA_TOKEN_KEYS: `1:${k(16)}`, AREA_TOKEN_KEY_CURRENT: '1' }), /32 bytes/);
  assert.throws(() => keyringFromEnv({ AREA_TOKEN_KEYS: `1:${k(32)}`, AREA_TOKEN_KEY_CURRENT: '3' }), /absent/);
  // v1 encore lisible après passage à v2, illisible une fois v1 retirée
  const c = ciphers['aes-256-gcm (node:crypto)'];
  const old = encrypt(c, { keys: kr.keys, current: 1 }, 'tok', 5);
  assert.equal(decrypt(c, kr, old, 5), 'tok');
  assert.throws(() => decrypt(c, { keys: new Map([[2, kr.keys.get(2)]]), current: 2 }, old, 5), /unknown key version 1/);
});
