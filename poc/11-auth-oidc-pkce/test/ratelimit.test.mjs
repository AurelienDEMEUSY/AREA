import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nestHeaders, nestTwoInstances, rlfTwoInstances } from '../src/ratelimit/experiments.mjs';

test('@nestjs/throttler non nommé : 429 + Retry-After standard, puis récupération', async () => {
  const r = await nestHeaders('default');
  assert.deepEqual(r.sequence.map((s) => s.status), [200, 200, 200, 200, 200, 429, 429]);
  assert.ok(r.sequence[5].headers['retry-after']);
  assert.equal(r.afterWait.status, 200);
});

test('@nestjs/throttler nommé : 429 avec Retry-After-<nom> et SANS Retry-After standard', async () => {
  const r = await nestHeaders('named');
  const h = r.sequence[5].headers;
  assert.equal(r.sequence[5].status, 429);
  assert.ok(h['retry-after-burst']);
  assert.equal(h['retry-after'], undefined);
});

test('@nestjs/throttler en mémoire : 2 instances ne partagent pas la limite', async () => {
  const r = await nestTwoInstances();
  assert.ok(r.attempts.filter((a) => a.status !== 429).length > r.limitPerWindow);
});

test('rate-limiter-flexible + PostgreSQL : limite partagée entre 2 instances', { skip: !process.env.PG_URL && 'PG_URL absent' }, async () => {
  const r = await rlfTwoInstances(process.env.PG_URL);
  assert.equal(r.attempts.filter((a) => a.status !== 429).length, r.limitPerWindow);
  assert.ok(r.attempts.filter((a) => a.status === 429).every((a) => Number(a.headers['retry-after']) > 0));
  assert.equal(r.afterWait.status, 200);
  assert.equal(r.logs.passwordsFoundInLogs, 0);
  assert.ok(r.logs.rateLimitedLines > 0);
});
