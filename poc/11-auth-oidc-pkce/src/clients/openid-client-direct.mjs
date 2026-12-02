// openid-client v6 utilisé directement. La bibliothèque est sans état : stocker state/verifier/nonce
// en session et les consommer une seule fois est du code applicatif (ici : ctx.session).
import * as client from 'openid-client';
import { CLIENT_SECRET, IDPS, PORTS } from '../config.mjs';

export const meta = { id: 'openid-client', name: 'openid-client (direct)', pkg: 'openid-client' };

export async function setup(idpKey) {
  // --- intégration ---
  const config = await client.discovery(new URL(IDPS[idpKey].issuer), 'area-web', CLIENT_SECRET, undefined, { execute: [client.allowInsecureRequests] });
  const redirect_uri = `http://127.0.0.1:${PORTS.direct}/cb`;
  async function start() {
    const verifier = client.randomPKCECodeVerifier();
    const state = client.randomState();
    const nonce = client.randomNonce();
    const url = client.buildAuthorizationUrl(config, {
      redirect_uri, scope: 'openid email', state, nonce,
      code_challenge: await client.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256',
    });
    return { authUrl: url.href, session: { verifier, state, nonce } };
  }
  async function callback(ctx, callbackUrl) {
    const pending = ctx.session;
    ctx.session = null; // consommé une seule fois, succès ou échec
    if (!pending) return { ok: false, error: 'app: aucun flux en attente dans cette session' };
    try {
      const tokens = await client.authorizationCodeGrant(config, new URL(callbackUrl), {
        pkceCodeVerifier: pending.verifier, expectedState: pending.state, expectedNonce: pending.nonce, idTokenExpected: true,
      });
      return { ok: true, sub: tokens.claims().sub };
    } catch (e) {
      return { ok: false, error: `${e.code ?? e.name}: ${e.error ?? ''} ${e.message}`.trim() };
    }
  }
  // --- fin intégration ---
  return {
    start, callback, close: async () => {},
    swapVerifier: (ctx, other) => { ctx.session.verifier = other.session.verifier; },
    dropVerifier: (ctx) => { ctx.session.verifier = undefined; },
    swapNonce: (ctx, other) => { ctx.session.nonce = other.session.nonce; },
  };
}
