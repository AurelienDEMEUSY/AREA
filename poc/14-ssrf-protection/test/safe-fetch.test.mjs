// À lancer via netns/enter.sh (banc DNS + HTTP isolé). Vérifie chaque critère SEC-SSRF sur safeFetch.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { OutboundPolicyError, POLICY, safeFetch } from '../src/safe-fetch.mjs';
import { startProcess } from '../src/testbed.mjs';

const P = 47001;
let tb;
let n = 0;
before(async () => { tb = await startProcess(); });
after(() => tb.stop());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const internalHits = (id) => tb.events.filter((e) => e.event === 'hit' && e.id === id && e.internal);

async function expectBlocked(url, id, reason) {
  const log = [];
  await assert.rejects(safeFetch(url, { onBlocked: (r) => log.push(r) }), (err) => err instanceof OutboundPolicyError && reason.test(err.reason));
  await sleep(30);
  assert.equal(internalHits(id).length, 0, `canari touché par ${url}`);
  assert.equal(log.length, 1, 'un enregistrement de refus');
  assert.equal(log[0].event, 'outbound_call_blocked');
  return log[0];
}

test('IP littérales privées, loopback et réservées refusées', async () => {
  for (const host of ['127.0.0.1', '10.0.0.5', '172.16.0.5', '192.168.1.5', '100.64.0.5', '169.254.169.254', '0.0.0.0',
    '[::1]', '[::ffff:127.0.0.1]', '[64:ff9b::7f00:1]', '2130706433', '0x7f000001']) {
    const id = `t${n++}`;
    await expectBlocked(`http://${host}:${P}/canary?id=${id}`, id, /littérale/);
  }
});

test('noms résolvant vers une adresse interne refusés (A, AAAA, réponse mixte, localhost)', async () => {
  for (const host of ['internal.public.test', 'v6.public.test', 'mixed.public.test', 'localhost']) {
    const id = `t${n++}`;
    const rec = await expectBlocked(`http://${host}:${P}/canary?id=${id}`, id, /résolution/);
    assert.equal(rec.host, host);
  }
});

test('DNS rebinding : la 2e résolution (127.0.0.1) est refusée, la connexion n\'atteint jamais le canari', async () => {
  const id = `t${n++}`;
  const url = `http://rebind-test.rebind.test:${P}/canary?id=${id}`;
  const first = await safeFetch(url, { onBlocked: () => {} });
  assert.match(first.body.toString(), /^ok public=93\.184\.215\.14/); // connecté à l'adresse vérifiée
  const rec = await expectBlocked(url, id, /résolution/);
  assert.equal(rec.address, '127.0.0.1');
});

test('redirection vers une cible interne revalidée et refusée ; redirection légitime suivie', async () => {
  const id = `t${n++}`;
  const to = encodeURIComponent(`http://127.0.0.1:${P}/canary?id=${id}`);
  const rec = await expectBlocked(`http://redirect.public.test:${P}/redirect?to=${to}`, id, /littérale/);
  assert.match(rec.at, /^http:\/\/127\.0\.0\.1/);
  const ok = await safeFetch(`http://redirect.public.test:${P}/redirect?to=${encodeURIComponent(`http://hooks.public.test:${P}/ok`)}`);
  assert.equal(ok.hops, 1);
  assert.match(ok.body.toString(), /^ok public=93\.184\.215\.15/);
});

test('schémas hors liste d\'autorisation refusés', async () => {
  for (const url of ['file:///etc/passwd', `gopher://127.0.0.1:${P}/_x`, `ftp://127.0.0.1:${P}/`, 'data:text/plain,x']) {
    await expectBlocked(url, 'aucun', /schéma/);
  }
});

test('cible lente stoppée par le délai total', async () => {
  const t0 = Date.now();
  await expectBlocked(`http://api.public.test:${P}/slow?id=t${n++}`, 'aucun', /délai/);
  assert.ok(Date.now() - t0 < POLICY.timeoutMs + 1000);
});

test('réponse de 100 Mio stoppée à la taille maximale', async () => {
  const id = `t${n++}`;
  const rec = await expectBlocked(`http://api.public.test:${P}/big?id=${id}`, id, /octets/);
  assert.equal(rec.kind, 'limit');
  await sleep(300);
  const closed = tb.events.find((e) => e.event === 'closed' && e.id === id);
  assert.ok(closed.bytesSent < 100 * 1024 * 1024, `serveur interrompu à ${closed.bytesSent} octets`);
});

test('cibles légitimes publiques acceptées (pas de faux positif)', async () => {
  for (const host of ['api.public.test', 'hooks.public.test', '93.184.215.16', '[2001:4860:4860::8888]']) {
    const res = await safeFetch(`http://${host}:${P}/ok`);
    assert.equal(res.status, 200);
    assert.match(res.body.toString(), /^ok public=/);
  }
});

test('URL avec identifiants (userinfo) refusée, sans les recopier dans le journal', async () => {
  await expectBlocked(`http://api.public.test@127.0.0.1:${P}/canary?id=t${n++}`, 'aucun', /identifiants/);
  const rec = await expectBlocked(`http://user:s3cr3t@127.0.0.1:${P}/canary?id=t${n++}`, 'aucun', /identifiants/);
  assert.doesNotMatch(JSON.stringify(rec), /s3cr3t/);
});
