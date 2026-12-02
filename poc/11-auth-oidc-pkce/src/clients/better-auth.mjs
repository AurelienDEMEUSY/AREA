// better-auth : plugin genericOAuth (OIDC générique), adaptateur mémoire, serveur node:http.
import http from 'node:http';
import { betterAuth } from 'better-auth';
import { genericOAuth } from 'better-auth/plugins/generic-oauth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { toNodeHandler } from 'better-auth/node';
import { CLIENT_SECRET, IDPS, PORTS } from '../config.mjs';
import { Jar, request } from '../browser.mjs';

export const meta = { id: 'better-auth', name: 'better-auth (genericOAuth)', pkg: 'better-auth' };
const BASE = `http://127.0.0.1:${PORTS.betterAuth}`;

export async function setup(idpKey) {
  const db = { user: [], session: [], account: [], verification: [] };
  const logs = [];
  // --- intégration ---
  const auth = betterAuth({
    baseURL: BASE,
    secret: 'poc-only-better-auth-secret-0123456789abcdef',
    database: memoryAdapter(db),
    trustedOrigins: [BASE],
    logger: { level: 'debug', log: (level, msg) => logs.push(`${level}: ${msg}`) },
    plugins: [genericOAuth({ config: [{
      providerId: idpKey, discoveryUrl: `${IDPS[idpKey].issuer}/.well-known/openid-configuration`,
      clientId: 'area-web', clientSecret: CLIENT_SECRET, scopes: ['openid', 'email'], pkce: true,
    }] })],
  });
  const server = http.createServer(toNodeHandler(auth));
  // --- fin intégration ---
  await new Promise((r) => server.listen(PORTS.betterAuth, '127.0.0.1', r));

  const pending = (ctx) => {
    const state = new URL(ctx.authUrl).searchParams.get('state');
    const row = db.verification.find((v) => v.value.includes(state) || v.identifier.includes(state));
    return row;
  };
  const edit = (ctx, fn) => { const row = pending(ctx); const v = JSON.parse(row.value); fn(v); row.value = JSON.stringify(v); };
  return {
    async start() {
      const jar = new Jar();
      const res = await request(jar, `${BASE}/api/auth/sign-in/social`, {
        method: 'POST', headers: { 'content-type': 'application/json', origin: BASE },
        body: JSON.stringify({ provider: idpKey, callbackURL: '/dashboard', errorCallbackURL: '/error' }),
      });
      const body = await res.json();
      if (!body.url) throw new Error(`sign-in: ${JSON.stringify(body)}`);
      return { authUrl: body.url, jar };
    },
    async callback(ctx, callbackUrl) {
      logs.length = 0;
      const res = await request(ctx.jar, callbackUrl);
      const loc = res.headers.get('location') ?? '';
      const ok = res.status === 302 && new URL(loc, BASE).pathname === '/dashboard' && ctx.jar.names(BASE).some((n) => n.includes('session_token'));
      const user = ok ? db.user.at(-1) : null;
      return ok ? { ok, sub: user?.email } : { ok: false, error: `HTTP ${res.status} -> ${loc} ${logs.filter((l) => /error|warn/i.test(l)).join(' | ').slice(0, 200)}`.trim() };
    },
    swapVerifier: (ctx, other) => { const o = JSON.parse(pending(other).value); edit(ctx, (v) => { v.codeVerifier = o.codeVerifier; }); },
    dropVerifier: (ctx) => edit(ctx, (v) => { v.codeVerifier = ''; }),
    swapNonce: (ctx, other) => {
      const o = JSON.parse(pending(other).value);
      if (!('idTokenNonce' in o)) throw new Error('aucun nonce stocké par better-auth pour ce flux');
      edit(ctx, (v) => { v.idTokenNonce = o.idTokenNonce; });
    },
    close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }),
    debug: () => ({ verification: db.verification.map((v) => ({ id: v.identifier, value: v.value.slice(0, 200) })) }),
  };
}
