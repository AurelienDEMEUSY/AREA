// IdP panva toujours testé (en processus) ; Keycloak si KEYCLOAK=1 (conteneur lancé par run.sh).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startPanva } from '../src/idp-panva.mjs';
import { runClient, redirectAllowList, mobileInterception } from '../src/oidc-scenarios.mjs';

const idps = ['panva', ...(process.env.KEYCLOAK === '1' ? ['keycloak'] : [])];
const clients = ['openid-client-direct', 'openid-client-passport', 'better-auth', 'authjs', 'arctic'];
let panva;
before(async () => { panva = await startPanva(); });
after(async () => { await panva.close(); });

for (const idp of idps) {
  for (const c of clients) {
    test(`${c} × ${idp} : login OK, rejeu/state/verifier/nonce/injection rejetés`, async () => {
      const rs = await runClient(await import(`../src/clients/${c}.mjs`), idp);
      for (const r of rs) assert.notEqual(r.pass, false, `${r.scenario} -> ${r.observed} (${r.detail})`);
      assert.equal(rs[0].observed, 'accepté');
      assert.equal(rs[0].authRequest.code_challenge_method, 'S256');
    });
  }
  test(`${idp} : redirect_uri, seule la valeur exacte est acceptée`, async () => {
    for (const r of await redirectAllowList(idp)) assert.equal(r.pass, true, `${r.variant}: ${r.detail}`);
  });
  test(`${idp} : mobile, code intercepté inutilisable sans le verifier`, async () => {
    for (const r of await mobileInterception(idp)) assert.notEqual(r.pass, false, `${r.scenario}: ${r.detail}`);
  });
}

if (idps.includes('keycloak')) {
  test('Keycloak : un joker /* dans la liste accepte un chemin en plus (mauvaise configuration)', async () => {
    const rs = await redirectAllowList('keycloak', 'area-web-wildcard');
    assert.equal(rs.find((r) => r.variant === 'chemin en plus').observed, 'accepté');
    assert.equal(rs.find((r) => r.variant === 'suffixe de domaine').observed, 'rejeté');
  });
}
