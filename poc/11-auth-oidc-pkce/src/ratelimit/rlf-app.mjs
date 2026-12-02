// Instance d'API de login limitée par rate-limiter-flexible, compteur partagé dans PostgreSQL.
// Usage : PG_URL=... node src/ratelimit/rlf-app.mjs <port>
import http from 'node:http';
import pg from 'pg';
import { RateLimiterPostgres } from 'rate-limiter-flexible';

export const LIMIT = { points: 5, duration: 10 }; // 5 tentatives / 10 s par adresse IP (court pour le test)
const port = Number(process.argv[2]);
const pool = new pg.Pool({ connectionString: process.env.PG_URL, max: 4 });
const limiter = await new Promise((resolve, reject) => {
  const l = new RateLimiterPostgres({ storeClient: pool, storeType: 'pg', tableName: 'rate_limits', keyPrefix: 'login', ...LIMIT },
    (err) => (err ? reject(err) : resolve(l)));
});
const log = (o) => console.log(JSON.stringify({ t: new Date().toISOString(), instance: port, ...o }));

http.createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const ip = req.headers['x-test-client-ip'] ?? req.socket.remoteAddress; // en-tête de test : simule une IP cliente
  try {
    await limiter.consume(ip);
  } catch (r) {
    if (r instanceof Error) { res.statusCode = 503; return res.end(); } // panne du store : on refuse (fail closed)
    const retry = Math.max(1, Math.ceil(r.msBeforeNext / 1000));
    log({ event: 'login_rate_limited', ip, route: req.url, retryAfterS: retry }); // jamais le corps (mot de passe)
    res.writeHead(429, { 'retry-after': String(retry), 'content-type': 'application/json' });
    return res.end(JSON.stringify({ error: 'too_many_requests' }));
  }
  const { email, password } = JSON.parse(body || '{}');
  const ok = email === 'alice@example.com' && password === 'correct horse';
  if (!ok) log({ event: 'login_failed', ip, route: req.url });
  res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ ok }));
}).listen(port, '127.0.0.1', () => log({ event: 'ready' }));
