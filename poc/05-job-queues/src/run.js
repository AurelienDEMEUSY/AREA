// Orchestrator: runs tests (a)..(h) for each candidate with separate worker processes, writes results/.
import { fork, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initAppSchema, makePool, median, now, percentile, sleep, waitFor } from './common.js';
import { toMarkdown } from './report.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const ALL = ['skiplocked', 'pgboss', 'graphile', 'bullmq-pg', 'bullmq-valkey', 'rabbitmq'];
const CANDIDATES = (process.env.CANDIDATES ?? ALL.join(',')).split(',');
const N_PERF = Number(process.env.N_PERF ?? 20000);
const RUNS = Number(process.env.RUNS ?? 3);
const TESTS = process.env.TESTS ?? 'abcdefg'; // debug: run a subset
const pool = makePool(10);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function spawnWorker(script, args) {
  const p = fork(join(DIR, script), args, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const w = { p, lat: [], exited: new Promise((r) => p.on('exit', r)) };
  w.ready = Promise.race([
    new Promise((res, rej) => {
      p.on('message', (m) => { if (m.ready) res(); if (m.lat) for (const x of m.lat) w.lat.push(x); });
      p.on('exit', (c) => rej(new Error(`worker ${args.join(' ')} exited (${c}) before ready`)));
    }),
    sleep(60000).then(() => { throw new Error('worker not ready after 60 s'); }),
  ]);
  w.stop = async (sig = 'SIGTERM') => { if (p.exitCode == null && p.signalCode == null) p.kill(sig); await w.exited; };
  return w;
}
const worker = (cand, q, id, conc = 1, sched = '') => spawnWorker('worker.js', [cand, q, id, String(conc), sched]);
const q1 = async (sql, args) => (await pool.query(sql, args)).rows[0];

// ---------- footprint ----------
const MEM_UNITS = { B: 1 / 2 ** 20, KiB: 1 / 1024, MiB: 1, GiB: 1024, kB: 1 / 1000, MB: 1, GB: 1000 };
const TMPFS = { 'poc-05-postgres': '/var/lib/postgresql', 'poc-05-valkey': '/data', 'poc-05-rabbitmq': '/var/lib/rabbitmq' };
function dockerMem() {
  try {
    const out = execFileSync('docker', ['stats', '--no-stream', '--format', '{{.Name}};{{.MemUsage}}'], { encoding: 'utf8' });
    const res = {};
    for (const line of out.trim().split('\n')) {
      const [name, mem] = line.split(';');
      if (!TMPFS[name]) continue;
      const m = mem.split('/')[0].trim().match(/([\d.]+)\s*([A-Za-z]+)/);
      // data dirs are on tmpfs (docker-compose.yml), which the cgroup counts as RAM: subtract it
      const tmpfsKiB = Number(execFileSync('docker', ['exec', name, 'df', '-k', TMPFS[name]], { encoding: 'utf8' }).trim().split('\n').at(-1).split(/\s+/)[2]);
      res[name] = Math.round((Number(m[1]) * (MEM_UNITS[m[2]] ?? NaN) - tmpfsKiB / 1024) * 10) / 10;
    }
    return res;
  } catch (e) { return { error: e.message }; }
}
function memSampler() {
  const peak = {};
  let on = true;
  const loop = (async () => {
    while (on) {
      const s = dockerMem();
      for (const [k, v] of Object.entries(s)) if (typeof v === 'number') peak[k] = Math.max(peak[k] ?? 0, v);
      await sleep(500);
    }
  })();
  return async () => { on = false; await loop; return peak; };
}

// ---------- tests ----------
async function testA(cand, A) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`insert into app_rows(candidate,note) values ($1,'rollback')`, [cand]);
    let id; let unsupported = null;
    try { id = await A.enqueueTx(client, 'qa', { kind: 'effect', test: 'a', key: 'rb' }); } catch (e) { unsupported = e.message; }
    await client.query('rollback');
    if (unsupported) {
      // dual write: the job is published outside the DB transaction, which is then rolled back
      await client.query('begin');
      await client.query(`insert into app_rows(candidate,note) values ($1,'dual-write')`, [cand]);
      const jid = await A.enqueue('qa', { kind: 'effect', test: 'a', key: 'dw' });
      await client.query('rollback');
      return { transactional: false, reason: unsupported, orphanJobAfterRollback: await A.jobExists('qa', jid), pass: false };
    }
    const rolledBackJobExists = await A.jobExists('qa', id);
    await client.query('begin');
    await client.query(`insert into app_rows(candidate,note) values ($1,'commit')`, [cand]);
    const id2 = await A.enqueueTx(client, 'qa', { kind: 'effect', test: 'a', key: 'ok' });
    await client.query('commit');
    const committedJobExists = await A.jobExists('qa', id2);
    return { transactional: true, rolledBackJobExists, committedJobExists, pass: !rolledBackJobExists && committedJobExists };
  } finally { client.release(); }
}

async function crashTrial(cand, A, k) {
  const w1 = worker(cand, 'qb', `b${k}a`);
  await w1.ready;
  await A.enqueue('qb', { kind: 'slow', test: 'b', key: `k${k}`, ms: 3000 });
  const started = await waitFor(() => q1(`select at from execlog where candidate=$1 and test='b' and key=$2 order by id limit 1`, [cand, `k${k}`]), 20000, 20);
  if (!started) { await w1.stop('SIGKILL'); return { error: 'job never started' }; }
  await w1.stop('SIGKILL');
  const tKill = now();
  const w2 = worker(cand, 'qb', `b${k}b`);
  await w2.ready;
  const again = await waitFor(() => q1(`select extract(epoch from at)*1000 as t from execlog where candidate=$1 and test='b' and key=$2 order by id offset 1 limit 1`, [cand, `k${k}`]), 45000, 50);
  const done = again ? await waitFor(() => q1(`select n from effects where candidate=$1 and test='b' and key=$2`, [cand, `k${k}`]), 15000) : null;
  await sleep(1000);
  const execs = (await q1(`select count(*)::int n from execlog where candidate=$1 and test='b' and key=$2`, [cand, `k${k}`])).n;
  await w2.stop();
  return {
    reexecuted: !!again, recoveryMs: again ? Math.round(again.t - tKill) : null, waitedMs: again ? undefined : 45000,
    completed: !!done, executions: execs, lost: !done, pass: !!done,
  };
}
async function testB(cand, A) {
  const trials = [];
  for (let k = 0; k < RUNS; k++) {
    trials.push(await crashTrial(cand, A, k));
    if (!trials[k].reexecuted) break; // no recovery within 45 s: repeating only burns time
  }
  return { ...trials[0], recoveryMs: median(trials.map((t) => t.recoveryMs)), executions: Math.max(...trials.map((t) => t.executions)),
    pass: trials.every((t) => t.pass), trials: trials.map((t) => t.recoveryMs) };
}

async function testC(cand, A) {
  const ws = [worker(cand, 'qc', 'c1', 5), worker(cand, 'qc', 'c2', 5)];
  await Promise.all(ws.map((w) => w.ready));
  await Promise.all(ws.map((w) => w.stop())); // all workers stopped
  const N = 1000;
  await A.enqueueBatch('qc', Array.from({ length: N }, (_, i) => ({ kind: 'effect', test: 'c', key: String(i) })));
  const ws2 = [worker(cand, 'qc', 'c3', 5), worker(cand, 'qc', 'c4', 5)];
  await Promise.all(ws2.map((w) => w.ready));
  const t0 = now();
  const count = () => q1(`select count(*)::int n, coalesce(sum(n-1),0)::int dups from effects where candidate=$1 and test='c'`, [cand]);
  await waitFor(async () => (await count()).n >= N, 60000, 50);
  const drainMs = now() - t0;
  await sleep(2000); // let late duplicates show up
  const r = await count();
  await Promise.all(ws2.map((w) => w.stop()));
  return { enqueued: N, processed: r.n, duplicates: r.dups, missing: N - r.n, drainMs: r.n >= N ? drainMs : null, pass: r.n === N && r.dups === 0 };
}

async function testD(cand, A) {
  const w = worker(cand, 'qd', 'd1', 5);
  await w.ready;
  await A.enqueue('qd', { kind: 'flaky', test: 'd', key: 'flaky', fail: 2 }, { retryLimit: 3, backoffMs: 1000 });
  await A.enqueue('qd', { kind: 'fixme', test: 'd', key: 'fixme' }, { retryLimit: 2, backoffMs: 1000 });
  const ok = await waitFor(() => q1(`select n from effects where candidate=$1 and test='d' and key='flaky'`, [cand]), 45000);
  const times = (await pool.query(`select extract(epoch from at)*1000 t from execlog where candidate=$1 and test='d' and key='flaky' order by id`, [cand])).rows.map((r) => Number(r.t));
  const delaysMs = times.slice(1).map((t, i) => Math.round(t - times[i]));
  const dead = await waitFor(async () => { const ids = await A.deadLetters('qd'); return ids.length ? ids : null; }, 45000, 200);
  const fixmeAttempts = (await q1(`select count(*)::int n from execlog where candidate=$1 and test='d' and key='fixme'`, [cand])).n;
  let replayed = null;
  if (dead) {
    await pool.query('insert into flags values ($1,$2) on conflict do nothing', [cand, 'fixme']); // "fix the bug"
    await A.replay('qd', dead);
    replayed = await waitFor(() => q1(`select n from effects where candidate=$1 and test='d' and key='fixme'`, [cand]), 30000);
  }
  await w.stop();
  return {
    flakySucceeded: !!ok, flakyAttempts: times.length, observedBackoffMs: delaysMs,
    deadLettered: !!dead, attemptsBeforeDead: fixmeAttempts, replaySucceeded: !!replayed,
    pass: !!ok && times.length === 3 && !!dead && !!replayed,
  };
}

async function testE(cand, A) {
  if (cand !== 'naive' && !A.schedule) return { supported: false, note: 'pas de planificateur intégré : chaque réplique devrait lancer son propre timer (= baseline naïve)' };
  const tickS = cand === 'graphile' ? 60 : 10;
  const ws = [1, 2, 3].map((i) => (cand === 'naive' ? spawnWorker('naive-cron.js', [`e${i}`]) : worker(cand, 'qe', `e${i}`, 1, 'sched')));
  await Promise.all(ws.map((w) => w.ready));
  const t0 = now();
  await sleep(60000);
  const t1 = now();
  await sleep(1500); // executions of the last tick may land slightly after it
  await Promise.all(ws.map((w) => w.stop()));
  const rows = (await pool.query(`select floor(extract(epoch from at)/$4)::bigint slot, count(*)::int n from execlog
    where candidate=$1 and test='e' and at >= to_timestamp($2/1000.0) and at < to_timestamp($3/1000.0) + interval '1.5 s'
    group by 1 order by 1`, [cand, t0, t1, tickS])).rows;
  const perTick = rows.map((r) => r.n);
  const first = await q1(`select extract(epoch from min(at))*1000 t from execlog where candidate=$1 and test='e' and at >= to_timestamp($2/1000.0)`, [cand, t0]);
  return { supported: true, tickSeconds: tickS, windowS: 60, ticks: perTick.length, executionsPerTick: perTick, totalExecutions: perTick.reduce((a, b) => a + b, 0),
    expectedOccurrences: Math.floor((t1 + 1500) / 1000 / tickS) - Math.floor(t0 / 1000 / tickS), firstExecAfterMs: first?.t ? Math.round(first.t - t0) : null,
    pass: perTick.length > 0 && perTick.every((n) => n === 1), ...(cand === 'graphile' && { note: 'cron Graphile à la minute : pas de pas de 10 s possible' }) };
}

async function testF(cand, A) {
  const w1 = worker(cand, 'qf', 'f1');
  await w1.ready;
  const tEnq = now();
  await A.enqueue('qf', { kind: 'delayed', test: 'f', key: 'k' }, { delayMs: 60000 });
  await sleep(20000);
  await w1.stop('SIGKILL'); // crash
  await sleep(10000);       // nobody running for 10 s
  const w2 = worker(cand, 'qf', 'f2');
  await w2.ready;
  const fired = await waitFor(() => q1(`select extract(epoch from at)*1000 t from execlog where candidate=$1 and test='f' order by id limit 1`, [cand]), 60000, 50);
  await sleep(3000);
  const execs = (await q1(`select count(*)::int n from execlog where candidate=$1 and test='f'`, [cand])).n;
  await w2.stop();
  return { fired: !!fired, firedAfterMs: fired ? Math.round(fired.t - tEnq) : null, latenessMs: fired ? Math.round(fired.t - tEnq - 60000) : null, executions: execs, pass: !!fired && execs === 1 };
}

async function testG(cand, A, info) {
  const ws = [worker(cand, 'qg', 'g1', 5), worker(cand, 'qg', 'g2', 5)];
  await Promise.all(ws.map((w) => w.ready));
  const got = () => ws.reduce((s, w) => s + w.lat.length, 0);
  const reset = () => ws.forEach((w) => { w.lat.length = 0; });
  const all = () => ws.flatMap((w) => w.lat).sort((a, b) => a - b);
  // idle latency: 50 single jobs, 40 ms apart, on idle workers
  await A.enqueueBatch('qg', Array.from({ length: 200 }, () => ({ kind: 'perf', t: now() }))); // warm-up
  await waitFor(() => got() >= 200, 60000, 20);
  reset();
  for (let i = 0; i < 50; i++) { await A.enqueue('qg', { kind: 'perf', t: now() }); await sleep(40); }
  await waitFor(() => got() >= 50, 30000, 20);
  const idle = all();
  const idleLatency = { p50: percentile(idle, 50), p99: percentile(idle, 99) };
  const runs = [];
  const stopMem = memSampler();
  for (let r = 0; r < RUNS; r++) {
    reset();
    await sleep(1000);
    const t0 = now();
    try {
      for (let i = 0; i < N_PERF; i += 1000) {
        const t = now();
        await A.enqueueBatch('qg', Array.from({ length: Math.min(1000, N_PERF - i) }, () => ({ kind: 'perf', t })));
      }
      const tEnq = now();
      const ok = await waitFor(() => got() >= N_PERF, 120000, 20);
      const tDone = now();
      await sleep(300); // flush last IPC batch
      const l = all();
      runs.push({ enqueueRate: Math.round(N_PERF / ((tEnq - t0) / 1000)), processRate: ok ? Math.round(N_PERF / ((tDone - t0) / 1000)) : null,
        processed: l.length, p50: percentile(l, 50), p99: percentile(l, 99), ...(ok ? {} : { error: `timeout: ${l.length}/${N_PERF} traités en 120 s` }) });
    } catch (e) { runs.push({ error: e.message }); }
    log(cand, 'g run', r, JSON.stringify(runs.at(-1)));
    if (runs.at(-1).error) break; // keep run.sh under 15 min
  }
  const peakMem = await stopMem();
  await Promise.all(ws.map((w) => w.stop()));
  const med = (k) => median(runs.map((x) => x[k]));
  return { jobs: N_PERF, runs: RUNS, workers: '2 processus × concurrence 5', idleLatencyMs: idleLatency,
    median: { enqueueRate: med('enqueueRate'), processRate: med('processRate'), p50: med('p50'), p99: med('p99') }, all: runs,
    peakMemMiB: Object.fromEntries(info.infra.map((c) => [c, peakMem[c] ?? null])) };
}

async function guarded(name, fn) {
  if (!TESTS.includes(name.at(-1))) return { skipped: true };
  const t = now();
  try { const r = await fn(); log(name, JSON.stringify(r).slice(0, 300)); return { ...r, durationMs: now() - t }; }
  catch (e) { log(name, 'ERROR', e.message); return { error: e.message, pass: false, durationMs: now() - t }; }
}

// ---------- main ----------
const t0 = now();
await initAppSchema(pool);
await pool.query('truncate effects, execlog, flags, app_rows');
const idleMem = dockerMem();
log('idle memory (MiB)', JSON.stringify(idleMem));
const results = { date: new Date().toISOString(), node: process.version, nPerf: N_PERF, runs: RUNS, idleMemMiB: idleMem, candidates: {} };

const naive = guarded('naive e', () => testE('naive', null)); // runs in background, independent of the candidates

for (const cand of CANDIDATES) {
  const mod = await import(`./adapters/${cand}.js`);
  const res = { info: mod.info };
  results.candidates[cand] = res;
  log('=====', cand);
  let A;
  try { A = await mod.create(); } catch (e) { res.error = `init: ${e.message}`; log(cand, res.error); continue; }
  const ef = Promise.all([guarded(`${cand} e`, () => testE(cand, A)), guarded(`${cand} f`, () => testF(cand, A))]);
  res.a = await guarded(`${cand} a`, () => testA(cand, A));
  res.b = await guarded(`${cand} b`, () => testB(cand, A));
  res.c = await guarded(`${cand} c`, () => testC(cand, A));
  res.d = await guarded(`${cand} d`, () => testD(cand, A));
  [res.e, res.f] = await ef;
  res.g = await guarded(`${cand} g`, () => testG(cand, A, mod.info));
  res.h = { extraContainers: mod.info.extraContainers, license: mod.info.license,
    idleMemMiB: Object.fromEntries(mod.info.infra.map((c) => [c, idleMem[c] ?? null])), peakMemDuringGMiB: res.g?.peakMemMiB ?? null };
  await Promise.race([A.close(), sleep(5000)]);
}
results.naive = await naive;
results.totalSeconds = Math.round((now() - t0) / 1000);

mkdirSync(join(DIR, '..', 'results'), { recursive: true });
writeFileSync(join(DIR, '..', 'results', 'results.json'), JSON.stringify(results, null, 2));
writeFileSync(join(DIR, '..', 'results', 'RESULTS.md'), toMarkdown(results));
log(`done in ${results.totalSeconds}s`);
await pool.end();
process.exit(0);
