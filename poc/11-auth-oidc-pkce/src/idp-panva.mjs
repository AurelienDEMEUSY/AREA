// Fournisseur OIDC local : panva oidc-provider, PKCE S256 obligatoire pour tous les clients,
// interaction de login automatique (utilisateur alice) pour piloter le flux sans navigateur.
import http from 'node:http';
import Provider from 'oidc-provider';
import { PORTS, CLIENT_SECRET, MOBILE_REDIRECT, redirectUris, IDPS, USER } from './config.mjs';

export async function startPanva() {
  const provider = new Provider(IDPS.panva.issuer, {
    clients: [
      { client_id: 'area-web', client_secret: CLIENT_SECRET, redirect_uris: redirectUris, response_types: ['code'], grant_types: ['authorization_code'], token_endpoint_auth_method: 'client_secret_basic' },
      { client_id: 'area-web-post', client_secret: CLIENT_SECRET, redirect_uris: redirectUris, response_types: ['code'], grant_types: ['authorization_code'], token_endpoint_auth_method: 'client_secret_post' },
      { client_id: 'area-mobile', application_type: 'native', token_endpoint_auth_method: 'none', redirect_uris: [MOBILE_REDIRECT], response_types: ['code'], grant_types: ['authorization_code'] },
    ],
    pkce: { required: () => true },
    findAccount: async (_ctx, sub) => ({ accountId: sub, claims: async () => ({ sub, email: USER.email, email_verified: true, name: 'Alice' }) }),
    claims: { openid: ['sub'], email: ['email', 'email_verified'], profile: ['name'] },
    interactions: { url: (_ctx, i) => `/interaction/${i.uid}` },
    features: { devInteractions: { enabled: false } },
    cookies: { keys: ['poc-only-cookie-key'] },
    renderError: async (ctx, out) => { ctx.type = 'json'; ctx.body = out; },
  });
  provider.proxy = false;
  const errors = [];
  provider.on('server_error', (_ctx, e) => errors.push(e.message));
  const cb = provider.callback();
  const server = http.createServer(async (req, res) => {
    const m = /^\/interaction\/([^/?]+)/.exec(req.url);
    if (!m) return cb(req, res);
    try {
      const d = await provider.interactionDetails(req, res);
      if (d.prompt.name === 'login') {
        return await provider.interactionFinished(req, res, { login: { accountId: USER.username } }, { mergeWithLastSubmission: false });
      }
      const grant = d.grantId ? await provider.Grant.find(d.grantId) : new provider.Grant({ accountId: d.session.accountId, clientId: d.params.client_id });
      const det = d.prompt.details;
      if (det.missingOIDCScope) grant.addOIDCScope(det.missingOIDCScope.join(' '));
      if (det.missingOIDCClaims) grant.addOIDCClaims(det.missingOIDCClaims);
      return await provider.interactionFinished(req, res, { consent: { grantId: await grant.save() } }, { mergeWithLastSubmission: true });
    } catch (e) {
      res.statusCode = 500; res.end(e.message);
    }
  });
  await new Promise((r) => server.listen(PORTS.panva, '127.0.0.1', r));
  return { provider, errors, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }) };
}
