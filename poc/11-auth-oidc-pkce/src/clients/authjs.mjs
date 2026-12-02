// Auth.js (@auth/core) : appelé directement avec des objets Request (pas besoin de serveur HTTP).
import { Auth } from '@auth/core';
import { CLIENT_SECRET, IDPS, PORTS } from '../config.mjs';
import { Jar } from '../browser.mjs';

export const meta = { id: 'authjs', name: 'Auth.js (@auth/core)', pkg: '@auth/core' };
const BASE = `http://127.0.0.1:${PORTS.authjs}`;

export async function setup(idpKey) {
  const errors = [];
  // --- intégration ---
  const config = {
    basePath: '/auth', trustHost: true, secret: 'poc-only-authjs-secret-0123456789abcdef',
    providers: [{ id: idpKey, name: idpKey, type: 'oidc', issuer: IDPS[idpKey].issuer, clientId: 'area-web', clientSecret: CLIENT_SECRET,
      checks: ['pkce', 'state', 'nonce'], authorization: { params: { scope: 'openid email' } } }],
    logger: { error: (e) => errors.push(`${e.type ?? e.name}: ${e.message} ${e.cause?.err?.message ?? e.cause?.message ?? ''}`), warn: () => {}, debug: () => {} },
  };
  const call = async (jar, url, init = {}) => {
    const res = await Auth(new Request(url, { ...init, redirect: 'manual', headers: { ...(init.headers ?? {}), cookie: jar.header(url) } }), config);
    jar.store(url, res);
    return res;
  };
  // --- fin intégration ---
  const cookieName = (jar, part) => jar.names(BASE).find((n) => n.includes(part));
  const swap = (part) => (ctx, other) => { const n = cookieName(ctx.jar, part); ctx.jar.set(BASE, n, other.jar.get(BASE, cookieName(other.jar, part))); };
  return {
    async start() {
      const jar = new Jar();
      const { csrfToken } = await (await call(jar, `${BASE}/auth/csrf`)).json();
      const res = await call(jar, `${BASE}/auth/signin/${idpKey}`, {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ csrfToken, callbackUrl: `${BASE}/dashboard` }).toString(),
      });
      const loc = res.headers.get('location');
      if (!loc || !loc.startsWith(IDPS[idpKey].issuer)) throw new Error(`signin: HTTP ${res.status} ${loc} ${errors.join(' | ')}`);
      return { authUrl: loc, jar };
    },
    async callback(ctx, callbackUrl) {
      errors.length = 0;
      const res = await call(ctx.jar, callbackUrl);
      const loc = res.headers.get('location') ?? '';
      const ok = loc === `${BASE}/dashboard` && Boolean(cookieName(ctx.jar, 'session-token'));
      return ok ? { ok: true, sub: 'session JWT émise' } : { ok: false, error: `HTTP ${res.status} -> ${loc.replace(BASE, '')} ${errors.join(' | ')}`.trim().slice(0, 300) };
    },
    swapVerifier: swap('pkce.code_verifier'),
    dropVerifier: (ctx) => ctx.jar.set(BASE, cookieName(ctx.jar, 'pkce.code_verifier'), undefined),
    swapNonce: swap('nonce'),
    close: async () => {},
    cookies: (ctx) => ctx.jar.names(BASE),
  };
}
