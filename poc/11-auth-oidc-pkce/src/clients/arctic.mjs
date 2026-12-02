// Arctic : client OAuth 2.0 générique. Pas de découverte OIDC, pas de vérification d'ID token :
// state, nonce et session sont à la charge de l'application (code ci-dessous).
import * as arctic from 'arctic';
import { CLIENT_SECRET, IDPS, PORTS } from '../config.mjs';

export const meta = { id: 'arctic', name: 'Arctic (OAuth2Client)', pkg: 'arctic' };

export async function setup(idpKey) {
  // --- intégration ---
  const discovery = await (await fetch(`${IDPS[idpKey].issuer}/.well-known/openid-configuration`)).json();
  const oauth = new arctic.OAuth2Client('area-web', CLIENT_SECRET, `http://127.0.0.1:${PORTS.direct}/cb`);
  async function start() {
    const state = arctic.generateState();
    const verifier = arctic.generateCodeVerifier();
    const nonce = arctic.generateState();
    const url = oauth.createAuthorizationURLWithPKCE(discovery.authorization_endpoint, state, arctic.CodeChallengeMethod.S256, verifier, ['openid', 'email']);
    url.searchParams.set('nonce', nonce);
    return { authUrl: url.href, session: { state, verifier, nonce } };
  }
  async function callback(ctx, callbackUrl) {
    const pending = ctx.session;
    ctx.session = null;
    if (!pending) return { ok: false, error: 'app: aucun flux en attente dans cette session' };
    const params = new URL(callbackUrl).searchParams;
    if (params.get('state') !== pending.state) return { ok: false, error: 'app: state différent' };
    try {
      const tokens = await oauth.validateAuthorizationCode(discovery.token_endpoint, params.get('code'), pending.verifier ?? null);
      const claims = arctic.decodeIdToken(tokens.idToken()); // décodage sans vérification de signature
      if (claims.nonce !== pending.nonce) return { ok: false, error: 'app: nonce différent' };
      return { ok: true, sub: claims.sub };
    } catch (e) {
      return { ok: false, error: `${e.constructor.name}: ${e.code ?? ''} ${e.message}`.trim() };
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
