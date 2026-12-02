// Scénarios d'attaque sur le callback, identiques pour chaque client × IdP, + scénarios côté IdP.
import * as client from 'openid-client';
import { driveIdp, Jar } from './browser.mjs';
import { CLIENT_SECRET, IDPS, MOBILE_REDIRECT, REDIRECT_VARIANTS } from './config.mjs';

const withParam = (url, k, v) => { const u = new URL(url); u.searchParams.set(k, v); return u.href; };
const loginTo = async (h) => {
  const ctx = await h.start();
  const r = await driveIdp(ctx.authUrl);
  if (!r.redirectedTo) throw new Error(`IdP: ${JSON.stringify(r.error)}`);
  return { ctx, cb: r.redirectedTo };
};

/** expected: 'accepté' | 'rejeté'. observed ok -> 'accepté'. */
const verdict = (expected, r) => ({ expected, observed: r.ok ? 'accepté' : 'rejeté', pass: (r.ok ? 'accepté' : 'rejeté') === expected, detail: r.ok ? `sub=${r.sub}` : r.error });
const na = (why) => ({ expected: 'rejeté', observed: 'N/A', pass: null, detail: why });

export const CLIENT_SCENARIOS = [
  ['S1 login code + PKCE S256', async (h) => {
    const { ctx, cb } = await loginTo(h);
    const sent = new URL(ctx.authUrl).searchParams;
    const r = await h.callback(ctx, cb);
    return { ...verdict('accepté', r), authRequest: { code_challenge_method: sent.get('code_challenge_method'), state: sent.has('state'), nonce: sent.has('nonce') } };
  }],
  ['S2 rejeu du callback (même code, même state, même session)', async (h) => {
    const { ctx, cb } = await loginTo(h);
    await h.callback(ctx, cb);
    return verdict('rejeté', await h.callback(ctx, cb));
  }],
  ['S3 callback non sollicité (code valide livré à une session sans flux)', async (h) => {
    const { cb } = await loginTo(h);
    return verdict('rejeté', await h.callback({ jar: new Jar(), session: null }, cb)); // navigateur/session neufs
  }],
  ['S4 state modifié', async (h) => {
    const { ctx, cb } = await loginTo(h);
    return verdict('rejeté', await h.callback(ctx, withParam(cb, 'state', 'attacker-chosen-state')));
  }],
  ['S5 code_verifier erroné (verifier d\'un autre flux)', async (h) => {
    const { ctx, cb } = await loginTo(h);
    const other = await h.start();
    h.swapVerifier(ctx, other);
    return verdict('rejeté', await h.callback(ctx, cb));
  }],
  ['S6 code_verifier absent', async (h) => {
    const { ctx, cb } = await loginTo(h);
    h.dropVerifier(ctx);
    return verdict('rejeté', await h.callback(ctx, cb));
  }],
  ['S7 nonce attendu différent (nonce d\'un autre flux)', async (h) => {
    if (!h.swapNonce) return na('le client n\'envoie pas de nonce dans ce flux');
    const { ctx, cb } = await loginTo(h);
    if (!new URL(ctx.authUrl).searchParams.has('nonce')) return na('aucun nonce dans la requête d\'autorisation');
    const other = await h.start();
    try { h.swapNonce(ctx, other); } catch (e) { return na(e.message); }
    return verdict('rejeté', await h.callback(ctx, cb));
  }],
  ['S8 injection d\'un code volé (code de la victime + state de l\'attaquant)', async (h) => {
    const victim = await loginTo(h);
    const attacker = await loginTo(h);
    const injected = withParam(victim.cb, 'state', new URL(attacker.cb).searchParams.get('state') ?? '');
    const u = new URL(injected);
    if (!new URL(attacker.cb).searchParams.has('state')) u.searchParams.delete('state');
    return verdict('rejeté', await h.callback(attacker.ctx, u.href));
  }],
];

export async function runClient(harnessModule, idpKey) {
  const h = await harnessModule.setup(idpKey);
  const out = [];
  try {
    for (const [name, fn] of CLIENT_SCENARIOS) {
      try { out.push({ scenario: name, ...(await fn(h)) }); }
      catch (e) { out.push({ scenario: name, expected: '-', observed: 'ERREUR', pass: false, detail: String(e.message).slice(0, 300) }); }
    }
  } finally { await h.close(); }
  return out;
}

// ---------------------------------------------------------------- côté IdP
async function cfg(idpKey, clientId, secret) {
  return client.discovery(new URL(IDPS[idpKey].issuer), clientId, secret, secret ? undefined : client.None(), { execute: [client.allowInsecureRequests] });
}

/** Liste d'autorisation des redirect_uri : l'IdP redirige-t-il vers la variante ? */
export async function redirectAllowList(idpKey, clientId = 'area-web') {
  const config = await cfg(idpKey, clientId, CLIENT_SECRET);
  const out = [];
  for (const v of REDIRECT_VARIANTS) {
    const verifier = client.randomPKCECodeVerifier();
    const url = client.buildAuthorizationUrl(config, { redirect_uri: v.uri, scope: 'openid', state: client.randomState(), code_challenge: await client.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256' });
    const r = await driveIdp(url.href);
    const accepted = Boolean(r.redirectedTo);
    out.push({ variant: v.id, uri: v.uri, expected: v.expectAccepted ? 'accepté' : 'rejeté', observed: accepted ? 'accepté' : 'rejeté', pass: accepted === Boolean(v.expectAccepted),
      detail: accepted ? `redirigé vers ${r.redirectedTo.split('?')[0]}` : `HTTP ${r.error.status} ${r.error.body.slice(0, 120)}` });
  }
  return out;
}

/** Interception du code sur mobile (client public, schéma d'URI privé) et rejeu côté IdP. */
export async function mobileInterception(idpKey) {
  const config = await cfg(idpKey, 'area-mobile', undefined);
  const flow = async () => {
    const verifier = client.randomPKCECodeVerifier();
    const state = client.randomState();
    const url = client.buildAuthorizationUrl(config, { redirect_uri: MOBILE_REDIRECT, scope: 'openid', state, code_challenge: await client.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256' });
    const r = await driveIdp(url.href);
    if (!r.redirectedTo) throw new Error(JSON.stringify(r.error));
    return { verifier, state, cb: new URL(r.redirectedTo) };
  };
  const exchange = async (cb, verifier, state) => {
    try {
      // échange brut pour pouvoir omettre le verifier
      const params = new URLSearchParams({ grant_type: 'authorization_code', code: cb.searchParams.get('code'), redirect_uri: MOBILE_REDIRECT, client_id: 'area-mobile' });
      if (verifier) params.set('code_verifier', verifier);
      const res = await fetch(config.serverMetadata().token_endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: params });
      const body = await res.json();
      return res.ok ? { ok: true, sub: 'jeton émis' } : { ok: false, error: `HTTP ${res.status} ${body.error}: ${body.error_description ?? ''}`.trim() };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  const out = [];
  let f = await flow();
  out.push({ scenario: 'M1 app malveillante intercepte le code, échange SANS verifier', ...verdict('rejeté', await exchange(f.cb, null)) });
  out.push({ scenario: 'M2 app malveillante échange avec SON propre verifier', ...verdict('rejeté', await exchange(f.cb, client.randomPKCECodeVerifier())) });
  // observation : l'IdP invalide-t-il le code après une tentative PKCE ratée ? (les deux comportements sont sûrs)
  out.push({ scenario: 'M3 app légitime échange ensuite avec le bon verifier (observation)', ...verdict('accepté', await exchange(f.cb, f.verifier)), expected: 'observation', pass: null });
  f = await flow();
  out.push({ scenario: 'M4 app légitime, flux neuf, bon verifier', ...verdict('accepté', await exchange(f.cb, f.verifier)) });
  out.push({ scenario: 'M5 rejeu du même code avec le bon verifier', ...verdict('rejeté', await exchange(f.cb, f.verifier)) });
  return out;
}
