// openid-client v6 + sa stratégie Passport (openid-client/passport), express 5 + express-session.
import http from 'node:http';
import express from 'express';
import session from 'express-session';
import passport from 'passport';
import * as client from 'openid-client';
import { Strategy } from 'openid-client/passport';
import { CLIENT_SECRET, IDPS, PORTS } from '../config.mjs';
import { Jar, request } from '../browser.mjs';

export const meta = { id: 'passport', name: 'openid-client/passport', pkg: 'openid-client' };
const BASE = `http://127.0.0.1:${PORTS.passport}`;

export async function setup(idpKey) {
  const store = new session.MemoryStore();
  // --- intégration ---
  const config = await client.discovery(new URL(IDPS[idpKey].issuer), 'area-web', CLIENT_SECRET, undefined, { execute: [client.allowInsecureRequests] });
  const app = express();
  app.use(session({ secret: 'poc-only-session-secret', resave: false, saveUninitialized: false, store }));
  app.use(passport.initialize());
  app.use(passport.session());
  passport.serializeUser((u, done) => done(null, u));
  passport.deserializeUser((u, done) => done(null, u));
  passport.use(idpKey, new Strategy({ config, scope: 'openid email', callbackURL: `${BASE}/auth/${idpKey}/callback` },
    (tokens, verified) => verified(null, { sub: tokens.claims().sub })));
  app.get(`/auth/${idpKey}`, passport.authenticate(idpKey));
  app.get(`/auth/${idpKey}/callback`, (req, res, next) => passport.authenticate(idpKey, (err, user, info) => {
    if (err || !user) return res.status(401).json({ ok: false, error: String(err?.message ?? err?.error ?? info?.message ?? info ?? 'refusé') });
    req.login(user, (e) => (e ? next(e) : res.json({ ok: true, sub: user.sub })));
  })(req, res, next));
  // --- fin intégration ---
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORTS.passport, '127.0.0.1', r));

  const sidOf = (ctx) => { const c = decodeURIComponent(ctx.jar.get(BASE, 'connect.sid')); return c.slice(2, c.lastIndexOf('.')); };
  const key = new URL(IDPS[idpKey].issuer).host; // clé de session par défaut de la stratégie
  const edit = (ctx, fn) => { const sid = sidOf(ctx); const s = JSON.parse(store.sessions[sid]); fn(s[key]); store.sessions[sid] = JSON.stringify(s); };
  const read = (ctx) => JSON.parse(store.sessions[sidOf(ctx)])[key];
  return {
    async start() {
      const jar = new Jar();
      const res = await request(jar, `${BASE}/auth/${idpKey}`);
      return { authUrl: res.headers.get('location'), jar };
    },
    async callback(ctx, callbackUrl) {
      const res = await request(ctx.jar, callbackUrl);
      return res.headers.get('content-type')?.includes('json') ? res.json() : { ok: false, error: `HTTP ${res.status}` };
    },
    swapVerifier: (ctx, other) => edit(ctx, (d) => { d.code_verifier = read(other).code_verifier; }),
    dropVerifier: (ctx) => edit(ctx, (d) => { delete d.code_verifier; }),
    swapNonce: null, // la stratégie n'envoie ni nonce ni state en flux code quand l'IdP annonce PKCE
    close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }),
  };
}
