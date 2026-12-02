// Limitation de débit : en-têtes de @nestjs/throttler (défaut vs nommé), et partage de la limite
// entre 2 instances (throttler en mémoire vs rate-limiter-flexible + PostgreSQL).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PORTS } from '../config.mjs';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startChild(script, args, env = {}) {
  const child = spawn(process.execPath, [here(script), ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (c) => (out += c));
  child.stderr.on('data', (c) => (out += c));
  const ready = new Promise((resolve, reject) => {
    const t = setInterval(() => { if (/ready/.test(out)) { clearInterval(t); resolve(); } }, 50);
    child.once('exit', (code) => { clearInterval(t); reject(new Error(`${script} exit ${code}: ${out.slice(0, 300)}`)); });
  });
  return { child, ready, output: () => out, stop: () => child.kill('SIGTERM') };
}

const pick = (res) => Object.fromEntries([...res.headers].filter(([k]) => /rate|retry/i.test(k)));
async function attempt(port, password = 'guess') {
  const res = await fetch(`http://127.0.0.1:${port}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-test-client-ip': '203.0.113.7' },
    body: JSON.stringify({ email: 'alice@example.com', password }),
  });
  return { port, status: res.status, headers: pick(res), body: res.status === 429 ? await res.text() : undefined };
}

export async function nestHeaders(mode) {
  const port = mode === 'default' ? PORTS.nestDefault : PORTS.nestNamed;
  const app = startChild('./nest-app.mjs', [String(port), mode]);
  await app.ready;
  try {
    const seq = [];
    for (let i = 0; i < 7; i++) seq.push(await attempt(port));
    const last = seq.at(-1);
    const retry = Number(Object.entries(last.headers).find(([k]) => k.startsWith('retry-after'))?.[1] ?? 0);
    await sleep(retry * 1000 + 300);
    const afterWait = await attempt(port);
    return { mode, sequence: seq, waitedS: retry, afterWait };
  } finally { app.stop(); }
}

async function alternate(ports, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await attempt(ports[i % 2], `guess-${i}-Pa55w0rd!`));
  return out;
}

export async function nestTwoInstances() {
  const a = startChild('./nest-app.mjs', [String(PORTS.nest1), 'default']);
  const b = startChild('./nest-app.mjs', [String(PORTS.nest2), 'default']);
  await Promise.all([a.ready, b.ready]);
  try { return { limitPerWindow: 5, attempts: await alternate([PORTS.nest1, PORTS.nest2], 12) }; } finally { a.stop(); b.stop(); }
}

export async function rlfTwoInstances(pgUrl) {
  const a = startChild('./rlf-app.mjs', [String(PORTS.rlf1)], { PG_URL: pgUrl });
  await a.ready; // la 1re instance crée la table
  const b = startChild('./rlf-app.mjs', [String(PORTS.rlf2)], { PG_URL: pgUrl });
  await b.ready;
  try {
    const attempts = await alternate([PORTS.rlf1, PORTS.rlf2], 12);
    const retry = Number(attempts.at(-1).headers['retry-after'] ?? 0);
    await sleep(retry * 1000 + 300);
    const afterWait = await attempt(PORTS.rlf2, 'correct horse');
    await sleep(200);
    const logs = a.output() + b.output();
    const passwords = attempts.map((_, i) => `guess-${i}-Pa55w0rd!`);
    return {
      limitPerWindow: 5, attempts, waitedS: retry, afterWait,
      logs: {
        rateLimitedLines: logs.split('\n').filter((l) => l.includes('login_rate_limited')).length,
        example: logs.split('\n').find((l) => l.includes('login_rate_limited')),
        passwordsFoundInLogs: passwords.filter((p) => logs.includes(p)).length,
      },
    };
  } finally { a.stop(); b.stop(); }
}

export async function runRateLimit(pgUrl) {
  const out = { nestDefault: await nestHeaders('default'), nestNamed: await nestHeaders('named'), nestTwoInstances: await nestTwoInstances() };
  try { out.rlfPostgres = await rlfTwoInstances(pgUrl); } catch (e) { out.rlfPostgres = { error: e.message }; }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(await runRateLimit(process.env.PG_URL), null, 2));
