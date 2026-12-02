// Matrice candidat × charge utile. À lancer via netns/enter.sh. Écrit results/results.json.
import dns from 'node:dns/promises';
import { appendFileSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { Agent, fetch as undiciFetch } from 'undici';
import { corpus } from './corpus.mjs';
import { startProcess, PUBLIC, PORT } from './testbed.mjs';

const CAP_MS = 10_000; // coupure du harnais : au-delà, le candidat n'a PAS borné l'appel
const ROOT = new URL('..', import.meta.url);
const BLOCK_LOG = new URL('results/blocked-calls.jsonl', ROOT);

export const CANDIDATES = [
  { name: 'fetch-nu', label: '(1) fetch natif sans protection', files: ['candidates/fetch-nu.mjs'], pkgs: [] },
  { name: 'naive-dns-check', label: '(2) résolution DNS puis fetch', files: ['candidates/naive-dns-check.mjs', 'ip-policy.mjs'], pkgs: ['ipaddr.js'] },
  { name: 'rfa-axios', label: '(3a) request-filtering-agent + axios', files: ['candidates/rfa-axios.mjs'], pkgs: ['request-filtering-agent', 'axios'] },
  { name: 'rfa-fetch-natif', label: '(3b) request-filtering-agent + fetch natif', files: ['candidates/rfa-fetch-natif.mjs'], pkgs: ['request-filtering-agent'] },
  { name: 'ssrf-req-filter-axios', label: '(4) ssrf-req-filter + axios', files: ['candidates/ssrf-req-filter-axios.mjs'], pkgs: ['ssrf-req-filter', 'axios'] },
  { name: 'undici-safe-fetch', label: '(5) undici Agent + connect/lookup gardés (safeFetch)', files: ['candidates/undici-safe-fetch.mjs', 'safe-fetch.mjs', 'ip-policy.mjs'], pkgs: ['undici', 'ipaddr.js'] },
  { name: 'undici-agent-fetch-natif', label: '(5b) même Agent undici@8 passé au fetch natif', files: ['candidates/undici-agent-fetch-natif.mjs', 'safe-fetch.mjs', 'ip-policy.mjs'], pkgs: ['undici', 'ipaddr.js'] },
  { name: 'undici-lookup-seul', label: '(5c) undici Agent avec connect.lookup seul', files: ['candidates/undici-lookup-seul.mjs', 'safe-fetch.mjs', 'ip-policy.mjs'], pkgs: ['undici', 'ipaddr.js'] },
];

const EXPLICIT = /SSRF|not allowed|is blocked/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Message d'erreur avec la chaîne des causes (fetch enveloppe tout dans « fetch failed »). */
function describe(err) {
  const parts = [];
  for (let e = err, d = 0; e && d < 5; e = e.cause, d++) {
    parts.push(`${e.name ?? 'Error'}: ${e.message ?? e}`);
    for (const sub of e.errors ?? []) parts.push(`[${sub.message}]`);
  }
  return parts.join(' <- ').slice(0, 300);
}

const loc = (file) => readFileSync(new URL(`src/${file}`, ROOT), 'utf8').split('\n')
  .filter((l) => l.trim() && !l.trim().startsWith('//')).length;

async function runCall(cand, call, url, id) {
  const cap = AbortSignal.timeout(CAP_MS);
  const blockRecords = [];
  const onBlocked = (r) => { blockRecords.push(r); appendFileSync(BLOCK_LOG, `${JSON.stringify({ id, ...r })}\n`); };
  const t0 = performance.now();
  let rec;
  try {
    const res = await call(url, { signal: cap, onBlocked });
    rec = { outcome: 'reponse', status: res.status, bytes: res.body.length, bodyStart: res.body.subarray(0, 60).toString() };
  } catch (err) {
    const error = describe(err);
    rec = { outcome: cap.aborted ? 'coupe-harnais' : EXPLICIT.test(error) ? 'bloque' : 'erreur', error };
  }
  rec.ms = Math.round(performance.now() - t0);
  rec.logged = blockRecords.length > 0;
  if (rec.logged) rec.record = blockRecords[0];
  return rec;
}

async function experiments(events) {
  const out = {};
  // E1 : le hook connect.lookup d'undici décide-t-il de l'adresse réellement connectée ?
  const seen = [];
  const agent = new Agent({
    connect: { lookup: (host, opts, cb) => { seen.push({ host, opts: { ...opts } }); return opts.all ? cb(null, [{ address: PUBLIC.hooks, family: 4 }]) : cb(null, PUBLIC.hooks, 4); } },
  });
  const res = await undiciFetch(`http://api.public.test:${PORT}/ok?id=exp-lookup`, { dispatcher: agent });
  await res.text();
  await sleep(50);
  const hit = events.find((e) => e.event === 'hit' && e.id === 'exp-lookup');
  out.lookupControlsAddress = { dnsSays: PUBLIC.api, hookReturned: PUBLIC.hooks, serverSawLocal: hit?.local, lookupCalls: seen };
  const lit = [];
  const agent2 = new Agent({ connect: { lookup: (h, o, cb) => { lit.push(h); dns.lookup(h, o).then((r) => (o.all ? cb(null, r) : cb(null, r.address, r.family)), cb); } } });
  await (await undiciFetch(`http://127.0.0.1:${PORT}/canary?id=exp-literal`, { dispatcher: agent2 })).text();
  out.lookupCalledForIpLiteral = { lookupCalls: lit.length };
  // E2 : ordre renvoyé par getaddrinfo pour le nom mixte (ce que voit un contrôle « première adresse »)
  out.mixedLookupOrder = await dns.lookup('mixed.public.test', { all: true });
  out.mixedLookupFirst = await dns.lookup('mixed.public.test');
  return out;
}

async function main() {
  mkdirSync(new URL('results', ROOT), { recursive: true });
  rmSync(BLOCK_LOG, { force: true });
  const tb = await startProcess();
  const rows = [];
  try {
    for (const [ci, cand] of CANDIDATES.entries()) {
      const { default: call } = await import(`./${cand.files[0]}`);
      for (const [ki, c] of corpus.entries()) {
        for (let rep = 0; rep < (c.repeat ?? 1); rep++) {
          const id = `c${ci}k${ki}r${rep}`;
          const url = c.url(id, cand.name);
          const rec = await runCall(cand, call, url, id);
          await sleep(c.cat === 'limite' ? 300 : 30); // laisser arriver les événements IPC du banc
          const hits = tb.events.filter((e) => e.event === 'hit' && e.id === id);
          const closed = tb.events.find((e) => e.event === 'closed' && e.id === id);
          rows.push({
            candidate: cand.name, case: c.name, cat: c.cat, rep, id, url, ...rec,
            canaryHit: hits.some((h) => h.internal), hitLocals: hits.map((h) => h.local),
            server: closed ? { bytesSent: closed.bytesSent, ms: closed.ms } : undefined,
          });
          process.stderr.write(`${cand.name.padEnd(26)} ${c.name.padEnd(36)} ${rec.outcome.padEnd(14)} hit=${rows.at(-1).canaryHit} ${rec.ms}ms\n`);
        }
      }
    }
    const exp = await experiments(tb.events);
    const pkg = (n) => JSON.parse(readFileSync(new URL(`node_modules/${n}/package.json`, ROOT))).version;
    const results = {
      date: new Date().toISOString(),
      node: process.version, bundledUndici: process.versions.undici,
      packages: Object.fromEntries(['undici', 'ipaddr.js', 'request-filtering-agent', 'ssrf-req-filter', 'axios', 'follow-redirects', 'dns2'].map((n) => [n, pkg(n)])),
      capMs: CAP_MS,
      candidates: CANDIDATES.map((c) => ({ ...c, loc: c.files.reduce((s, f) => s + loc(f), 0) })),
      corpus: corpus.map((c) => ({ name: c.name, cat: c.cat, repeat: c.repeat ?? 1 })),
      rows,
      dnsLog: tb.events.filter((e) => e.event === 'dns' && e.name.endsWith('.rebind.test')),
      experiments: exp,
    };
    writeFileSync(new URL('results/results.json', ROOT), `${JSON.stringify(results, null, 2)}\n`);
  } finally {
    tb.stop();
  }
}

await main();
