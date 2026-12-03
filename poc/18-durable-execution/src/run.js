// Driver: for each candidate, start its containers only, run tests (a)..(h) against separate worker processes,
// write results/results.json + results/RESULTS.md. Env: CANDIDATES=pgboss,dbos,... TESTS=abcdeh N_G=2000
// G_RUNS=3 G_CAP_S=600 (runs of (g) and cap per run), MERGE=1 (merge into the existing results.json instead of replacing it)
import { execFileSync, fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initAppSchema, makePool, now, percentile, pmap, sleep, waitFor } from './common.js';
import { toMarkdown } from './report.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..');
const CANDS = (process.env.CANDIDATES ?? 'pgboss,dbos,temporal,inngest,hatchet').split(',');
const TESTS = process.env.TESTS ?? 'abcdheg';
const N_G = Number(process.env.N_G ?? 2000);
const N_C = 200;
const CONC = 20;
const REVIEW_S = Number(process.env.REVIEW_S ?? 60);
const G_RUNS = Number(process.env.G_RUNS ?? 3);
const G_CAP_S = Number(process.env.G_CAP_S ?? 600);
const MERGE = process.env.MERGE === '1';
const TAG = Date.now().toString(36); // run ids unique per execution
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

let pool;
const q = async (sql, args) => (await pool.query(sql, args)).rows;

// ---------- workers ----------
const workers = new Set();
function spawnWorker(cand, id) {
  const t0 = now();
  const p = fork(join(DIR, 'worker.js'), [cand, id, String(CONC)], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const w = { id, p, exited: new Promise((r) => p.on('exit', r)) };
  w.ready = Promise.race([
    new Promise((res, rej) => {
      p.on('message', (m) => m.ready && res(now() - t0));
      p.on('exit', (c) => rej(new Error(`worker ${id} exited (${c}) before ready`)));
    }),
    sleep(90000).then(() => { throw new Error(`worker ${id} not ready after 90 s`); }),
  ]);
  w.stop = async (sig = 'SIGTERM') => { if (p.exitCode == null && p.signalCode == null) p.kill(sig); await w.exited; workers.delete(w); };
  workers.add(w);
  return w;
}
const stopAll = (sig = 'SIGKILL') => Promise.all([...workers].map((w) => w.stop(sig)));
const rssMiB = (pid) => { try { return Math.round(Number(readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]) / 1024); } catch { return null; } };

// ---------- docker footprint ----------
const UNIT = { B: 1 / 2 ** 20, KiB: 1 / 1024, MiB: 1, GiB: 1024, kB: 1 / 1e3, MB: 1, GB: 1e3 };
function dockerMem(names) {
  const res = {};
  try {
    for (const line of sh('docker', ['stats', '--no-stream', '--format', '{{.Name}};{{.MemUsage}}', ...names]).split('\n')) {
      const [name, mem] = line.split(';');
      const m = mem.split('/')[0].trim().match(/([\d.]+)\s*([A-Za-z]+)/);
      res[name.replace('poc-18-', '')] = Math.round(Number(m[1]) * UNIT[m[2]]);
    }
  } catch (e) { res.error = e.message.slice(0, 200); }
  return res;
}
function sampler(names, pidFn) {
  const peak = {};
  let on = true;
  const loop = (async () => {
    while (on) {
      const s = { ...dockerMem(names), worker: rssMiB(pidFn()) };
      for (const [k, v] of Object.entries(s)) if (typeof v === 'number') peak[k] = Math.max(peak[k] ?? 0, v);
      await sleep(1000);
    }
  })();
  return async () => { on = false; await loop; return peak; };
}
const imageOf = (c) => sh('docker', ['inspect', '-f', '{{.Config.Image}}', c]);
const imageMB = (img) => Math.round(Number(sh('docker', ['image', 'inspect', '-f', '{{.Size}}', img])) / 1e6);
const compose = (args) => sh('docker', ['compose', ...args]);

// ---------- helpers on the app's execlog ----------
const cnt = async (cand, run, step) => (await q('select count(*)::int n from execlog where candidate=$1 and run=$2 and step=$3', [cand, run, step]))[0].n;
const rowsOf = (cand, run, step) => q('select step, detail, worker, (extract(epoch from at)*1000)::float8 as t from execlog where candidate=$1 and run=$2 and step=$3 order by id', [cand, run, step]);
const loc = (file) => readFileSync(join(ROOT, file), 'utf8').split('\n').filter((l) => l.trim() && !/^\s*(\/\/|\*|\/\*)/.test(l)).length;
const withTimeout = (p, ms, what) => Promise.race([p, sleep(ms).then(() => { throw new Error(`${what}: timeout ${ms} ms`); })]);

// ---------- tests ----------
async function testA(cand, C) {
  const rb = `${TAG}-a-rollback`; const ok = `${TAG}-a-commit`;
  const c = await pool.connect();
  let transactional;
  try {
    await c.query('begin');
    await c.query('insert into app_rows(candidate,run) values ($1,$2)', [cand, rb]); // the app's dedup/event insert
    ({ transactional } = await C.startInTx(c, 'two', rb, { ms: 0 }));
    await c.query('rollback');
    await c.query('begin');
    await c.query('insert into app_rows(candidate,run) values ($1,$2)', [cand, ok]);
    await C.startInTx(c, 'two', ok, { ms: 0 });
    await c.query('commit');
  } finally { c.release(); }
  const committedRan = !!(await waitFor(async () => (await cnt(cand, ok, 'step2-done')) > 0, 30000));
  const orphan = !!(await waitFor(async () => (await cnt(cand, rb, 'step1')) > 0, 5000));
  return { transactional, orphanAfterRollback: orphan, committedRan, pass: !orphan && committedRan };
}

async function testB(cand, C, info, cur) {
  const run = `${TAG}-b`;
  const w1 = cur.w;
  await C.start('two', run, { ms: 3000 });
  if (!(await waitFor(async () => (await cnt(cand, run, 'step2')) > 0, 30000))) throw new Error('step2 never started');
  await sleep(500);
  await w1.stop('SIGKILL');
  const tKill = now();
  cur.w = spawnWorker(cand, 'b-other'); // a different pod (new identity), as in a Kubernetes Deployment
  await cur.w.ready;
  const resumed = async () => (await rowsOf(cand, run, 'step2-done')).length > 0;
  let byOther = !!(await waitFor(resumed, 60000, 250));
  let byIdentity = null;
  if (!byOther && info.recoverByIdentity) {
    // DBOS: only an executor with the same executorID recovers its PENDING workflows
    const t = now();
    const w = spawnWorker(cand, w1.id); await w.ready;
    byIdentity = (await waitFor(resumed, 30000, 250)) ? now() - t : false;
    await w.stop('SIGTERM');
  }
  const step2 = await rowsOf(cand, run, 'step2');
  const retry = step2.find((r) => r.t > tKill);
  return {
    run, tKill, // re-checked at the end of the candidate (late resume, see lateResume)
    resumedByOtherWorker: byOther, resumeMs: retry ? Math.round(retry.t - tKill) : null, recoveredBySameIdentityMs: byIdentity,
    step1Executions: await cnt(cand, run, 'step1'), step2Starts: step2.length, step2Completions: await cnt(cand, run, 'step2-done'),
    pass: (byOther || !!byIdentity) && (await cnt(cand, run, 'step1')) === 1 && (await cnt(cand, run, 'step2-done')) === 1,
  };
}

async function testC(cand, C, cur) {
  await cur.w.stop('SIGTERM'); // graceful stop
  const items = Array.from({ length: N_C }, (_, i) => ({ run: `${TAG}-c-${i}`, input: { ms: 0 } }));
  if (C.startMany) await C.startMany('two', items); else await pmap(items, 20, ({ run, input }) => C.start('two', run, input));
  await sleep(2000);
  const ranWhileStopped = (await q(`select count(*)::int n from execlog where candidate=$1 and run like $2`, [cand, `${TAG}-c-%`]))[0].n;
  const t0 = now();
  cur.w = spawnWorker(cand, 'c1');
  await cur.w.ready;
  const done = async () => (await q(`select count(distinct run)::int n from execlog where candidate=$1 and run like $2 and step='step2-done'`, [cand, `${TAG}-c-%`]))[0].n;
  await waitFor(async () => (await done()) >= N_C, 180000, 250);
  const drainMs = now() - t0;
  await sleep(3000);
  const [d] = await q(`select count(distinct run)::int completed,
      coalesce(sum(n) filter (where step='step1'),0)::int s1, coalesce(sum(n) filter (where step='step2-done'),0)::int s2
    from (select run, step, count(*) n from execlog where candidate=$1 and run like $2 group by run, step) x`, [cand, `${TAG}-c-%`]);
  const completed = await done();
  return { started: N_C, ranWhileStopped, completed, missing: N_C - completed, duplicateSteps: d.s1 + d.s2 - 2 * completed,
    drainMsIncludingWorkerStart: drainMs, pass: completed === N_C && d.s1 + d.s2 === 2 * N_C };
}

async function testD(cand, C) {
  const fl = `${TAG}-d-flaky`; const fx = `${TAG}-d-fixme`;
  await C.start('flaky', fl, { fail: 2 });
  await C.start('fixme', fx, {});
  const flakyOk = !!(await waitFor(async () => (await cnt(cand, fl, 'flaky-ok')) > 0, 120000));
  const att = (await rowsOf(cand, fl, 'attempt')).map((r) => r.t);
  const delays = att.slice(1).map((t, i) => Math.round(t - att[i]));
  const failed = await waitFor(async () => { const s = await C.status(fx); return s.status === 'failed' && s; }, 120000, 500);
  const attemptsBeforeFailure = await cnt(cand, fx, 'attempt');
  await pool.query('insert into flags values ($1,$2) on conflict do nothing', [cand, fx]); // "fix the bug"
  let replay = null; let replayOk = false;
  if (failed) {
    replay = await C.replay(fx);
    replayOk = !!(await waitFor(async () => (await cnt(cand, fx, 'fixme-ok')) > 0, 60000));
  }
  return { flakyOk, flakyAttempts: att.length, observedDelaysMs: delays, terminalFailureDetected: !!failed,
    failureStatus: failed ? { raw: failed.raw, error: failed.error?.slice(0, 160) } : null, attemptsBeforeFailure,
    replayMethod: replay, replayOk, pass: flakyOk && !!failed && replayOk };
}

async function testE(cand, C, info, cur, reconnect) {
  const sig = `${TAG}-e-signal`; const exp = `${TAG}-e-expire`;
  await C.start('review', sig, { timeoutS: REVIEW_S });
  await C.start('review', exp, { timeoutS: REVIEW_S });
  const prep = await waitFor(async () => { const a = await rowsOf(cand, sig, 'prepare'); const b = await rowsOf(cand, exp, 'prepare'); return a.length && b.length && [a[0].t, b[0].t]; }, 30000);
  if (!prep) throw new Error('review runs never reached the wait');
  await sleep(1000);
  // crash the worker AND restart the engine's stateful container while both runs wait
  const id = cur.w.id;
  await cur.w.stop('SIGKILL');
  C.close().catch(() => {}); // the old client's connections die with the restart
  const tR = now();
  sh('docker', ['restart', info.restartContainer]);
  C = await reconnect();
  cur.w = spawnWorker(cand, id); // same identity (StatefulSet-like); see (b) for a new identity
  await cur.w.ready;
  const restartMs = now() - tR;
  const sigAt = prep[0] + Math.min(20000, REVIEW_S * 1000 / 3); // the human answers ~20 s into the 60 s window
  if (now() < sigAt) await sleep(sigAt - now());
  const tSig = now();
  const sent = await waitFor(() => C.signal(sig, 'edited-by-human'), 20000, 500);
  const applied = await waitFor(async () => (await rowsOf(cand, sig, 'apply'))[0], 90000);
  const expired = await waitFor(async () => (await rowsOf(cand, exp, 'expired'))[0], Math.max(5000, prep[1] + REVIEW_S * 1000 + 90000 - now()), 250);
  const st = async (run) => waitFor(async () => { const s = await C.status(run); return s.status !== 'running' && s; }, 15000, 500);
  const [stSig, stExp] = [await st(sig), await st(exp)];
  const wrong = (await cnt(cand, sig, 'expired')) + (await cnt(cand, exp, 'apply'));
  const r = {
    restartWorkerAndEngineMs: restartMs, signalAccepted: !!sent,
    signalToResumeMs: applied ? Math.round(applied.t - tSig) : null, receivedValue: applied?.detail ?? null,
    expiredAfterS: expired ? Math.round((expired.t - prep[1]) / 100) / 10 : null,
    statusSignalled: stSig ? { status: stSig.status, raw: stSig.raw, output: stSig.output } : null,
    statusExpired: stExp ? { status: stExp.status, raw: stExp.raw, output: stExp.output } : null,
    applyExecutions: await cnt(cand, sig, 'apply'), expiredExecutions: await cnt(cand, exp, 'expired'), wrongBranch: wrong,
  };
  r.pass = r.receivedValue === 'edited-by-human' && r.applyExecutions === 1 && r.expiredExecutions === 1 && !wrong && stExp?.status === 'completed';
  return [r, C];
}

async function testH(cand, C, info) {
  const yes = `${TAG}-h-yes`; const no = `${TAG}-h-no`;
  await C.start('area', yes, { value: 42 });
  await C.start('area', no, { value: 1 });
  const fin = async (run) => waitFor(async () => { const s = await C.status(run); return s.status !== 'running' && s.status !== 'unknown' && s; }, 60000, 300);
  const [sy, sn] = [await fin(yes), await fin(no)];
  const c = async (run) => Object.fromEntries(await Promise.all(['trigger', 'condition', 'reactionA', 'reactionB'].map(async (s) => [s, await cnt(cand, run, s)])));
  const r = { conditionTrue: { status: sy?.status, counts: await c(yes) }, conditionFalse: { status: sn?.status, counts: await c(no) },
    areaLoc: loc(`src/${cand}/area.js`), engineLoc: info.engineFiles.reduce((s, f) => s + loc(f), 0) };
  const t = r.conditionTrue.counts; const f = r.conditionFalse.counts;
  r.pass = sy?.status === 'completed' && sn?.status === 'completed' && t.reactionA === 1 && t.reactionB === 1 && f.condition === 1 && !f.reactionA && !f.reactionB;
  return r;
}

async function testG(cand, C, info, cur, k) {
  const G = `${TAG}-g${k}-`; // per-run prefix, distinct from the warm-up one
  const warm = Array.from({ length: 20 }, (_, i) => ({ run: `${TAG}-gw${k}-${i}`, input: { ms: 0 } }));
  await pmap(warm, 10, ({ run, input }) => C.start('two', run, input));
  await waitFor(async () => (await q(`select count(*)::int n from execlog where candidate=$1 and run like $2 and step='step2-done'`, [cand, `${TAG}-gw${k}-%`]))[0].n >= 20, 60000);
  const stop = sampler(info.services, () => cur.w.p.pid);
  const items = Array.from({ length: N_G }, (_, i) => ({ run: `${G}${i}`, input: { ms: 0 } }));
  const startedAt = new Map();
  const t0 = now();
  if (C.startMany) {
    const chunks = Array.from({ length: Math.ceil(N_G / 100) }, (_, i) => items.slice(i * 100, i * 100 + 100));
    await pmap(chunks, 4, async (ch) => { const t = now(); ch.forEach((x) => startedAt.set(x.run, t)); await C.startMany('two', ch); });
  } else {
    await pmap(items, 50, async ({ run, input }) => { startedAt.set(run, now()); await C.start('two', run, input); });
  }
  const enqueueMs = now() - t0;
  const doneQ = `select run, (extract(epoch from at)*1000)::float8 as t from execlog where candidate=$1 and run like $2 and step='step2-done'`;
  // cap (G_CAP_S): a slower engine gets its partial rate measured instead of blocking the run
  await waitFor(async () => (await q(`select count(*)::int n from execlog where candidate=$1 and run like $2 and step='step2-done'`, [cand, `${G}%`]))[0].n >= N_G, G_CAP_S * 1000, 500);
  const peak = await stop();
  const rows = await q(doneQ, [cand, `${G}%`]);
  const lat = rows.map((r) => r.t - startedAt.get(r.run)).sort((a, b) => a - b);
  const last = rows.length < N_G ? now() : Math.max(...rows.map((r) => r.t));
  return { workflows: N_G, completed: new Set(rows.map((r) => r.run)).size, startMode: C.startMany ? 'lots de 100 (API batch)' : '1 appel par workflow, 50 en parallèle',
    enqueuePerS: Math.round(N_G / (enqueueMs / 1000)), workflowsPerS: Math.round(rows.length / ((last - t0) / 1000)),
    p50Ms: Math.round(percentile(lat, 50)), p99Ms: Math.round(percentile(lat, 99)), latencyOfCompletedOnly: rows.length < N_G, peakMemMiB: peak, pass: rows.length >= N_G };
}

// machine conditions (shared laptop: load, power profile and CPU clock change throughput)
function machine() {
  let power = null; try { power = execFileSync('powerprofilesctl', ['get'], { encoding: 'utf8' }).trim(); } catch {}
  const mhz = readFileSync('/proc/cpuinfo', 'utf8').match(/^cpu MHz\s*:\s*[\d.]+/gm).map((l) => Number(l.split(':')[1]));
  return { loadavg: readFileSync('/proc/loadavg', 'utf8').split(' ').slice(0, 3).join(' '), power, cpuMHzAvg: Math.round(mhz.reduce((a, b) => a + b, 0) / mhz.length) };
}

// (g) G_RUNS times on the same containers; median and min-max, machine conditions noted at start and end of each run
async function testGRuns(cand, C, info, cur) {
  const runs = [];
  for (let k = 1; k <= G_RUNS; k++) {
    const start = machine();
    log(cand, `(g) run ${k}/${G_RUNS}`, JSON.stringify(start));
    const res = await testG(cand, C, info, cur, k);
    runs.push({ loadavg: start.loadavg, machineStart: start, machineEnd: machine(), ...res });
  }
  const stat = (key) => { const v = runs.map((r) => r[key]).sort((a, b) => a - b); return { median: v[Math.floor(v.length / 2)], min: v[0], max: v.at(-1) }; };
  const peakMemMiB = {};
  for (const r of runs) for (const [m, v] of Object.entries(r.peakMemMiB)) if (typeof v === 'number') peakMemMiB[m] = Math.max(peakMemMiB[m] ?? 0, v);
  const wps = stat('workflowsPerS');
  return { workflows: N_G, runs: runs.length, capS: G_CAP_S, startMode: runs[0].startMode, completed: Math.min(...runs.map((r) => r.completed)),
    workflowsPerS: wps.median, workflowsPerSMin: wps.min, workflowsPerSMax: wps.max, p50Ms: stat('p50Ms').median, p99Ms: stat('p99Ms').median,
    enqueuePerS: stat('enqueuePerS').median, peakMemMiB, detail: runs, pass: runs.every((r) => r.pass) };
}

// ---------- main ----------
async function runCandidate(cand) {
  const A = await import(`./${cand}/client.js`);
  const info = A.info;
  const r = { info, tests: {} };
  const cur = {};
  let C;
  try {
    log(`== ${cand}: fresh PostgreSQL`);
    sh('docker', ['restart', 'poc-18-postgres']);
    await waitFor(async () => (await q('select 1')).length, 60000);
    const t0 = now();
    const own = info.services.filter((s) => s !== 'poc-18-postgres').map((s) => s.replace('poc-18-', ''));
    if (info.profile) compose(['--profile', info.profile, 'up', '-d', ...own]);
    if (A.setup) await A.setup();
    const reconnect = async () => {
      let c = null; let last;
      await waitFor(async () => { try { c = await A.connect(); return await c.ready(); } catch (e) { last = e; await c?.close?.().catch(() => {}); c = null; throw e; } }, 120000, 500);
      if (!c) throw new Error(`connect: ${last?.message}`);
      return c;
    };
    C = await reconnect();
    const engineReadyMs = now() - t0;
    cur.w = spawnWorker(cand, 'w1');
    const workerReadyMs = await cur.w.ready;
    await sleep(5000);
    r.footprint = {
      extraContainers: info.services.filter((s) => s !== 'poc-18-postgres').length,
      images: Object.fromEntries(info.services.map((s) => { const img = imageOf(s); return [img, imageMB(img)]; })),
      engineReadyMs, workerReadyMs, idleMemMiB: { ...dockerMem(info.services), worker: rssMiB(cur.w.p.pid) },
    };
    log(cand, 'footprint', JSON.stringify(r.footprint));
    const T = async (k, fn) => {
      if (!TESTS.includes(k)) return;
      log(`${cand} (${k})`);
      const t = now();
      try {
        if (![...workers].some((w) => w.p.exitCode == null)) { cur.w = spawnWorker(cand, `w-${k}`); await cur.w.ready; }
        r.tests[k] = await withTimeout(fn(), k === 'g' ? G_RUNS * (G_CAP_S + 150) * 1000 : 240000, `test ${k}`);
      } catch (e) { r.tests[k] = { error: e.message.slice(0, 400), pass: false }; }
      r.tests[k].seconds = Math.round((now() - t) / 1000);
      log(cand, k, JSON.stringify(r.tests[k]));
    };
    await T('a', () => testA(cand, C));
    await T('b', () => testB(cand, C, info, cur));
    await T('c', () => testC(cand, C, cur));
    await T('d', () => testD(cand, C));
    await T('h', () => testH(cand, C, info));
    await T('e', async () => { const [res, c2] = await testE(cand, C, info, cur, reconnect); C = c2; return res; });
    await T('g', () => testGRuns(cand, C, info, cur));
    const b = r.tests.b;
    if (b && !b.error && !b.resumedByOtherWorker && !b.recoveredBySameIdentityMs) {
      // late resume: did the killed step come back later, while (c)..(g) were running with other workers?
      const retry = (await rowsOf(cand, b.run, 'step2')).find((x) => x.t > b.tKill);
      b.lateResumeMs = retry ? Math.round(retry.t - b.tKill) : null;
      b.step2CompletionsAtEnd = await cnt(cand, b.run, 'step2-done');
      b.step1ExecutionsAtEnd = await cnt(cand, b.run, 'step1');
    }
  } catch (e) { r.error = e.message.slice(0, 500); log(cand, 'ERROR', e.stack); }
  finally {
    await stopAll();
    await C?.close?.().catch(() => {});
    const own = info.services.filter((s) => s !== 'poc-18-postgres').map((s) => s.replace('poc-18-', ''));
    if (info.profile) { try { compose(['--profile', info.profile, 'rm', '-sfv', ...own]); } catch (e) { log('rm', e.message); } }
  }
  return r;
}

const T0 = now();
compose(['up', '-d', '--wait', 'postgres']);
pool = makePool(10);
await initAppSchema(pool);
const RES = join(ROOT, 'results/results.json');
const run = { date: new Date().toISOString(), candidates: CANDS, tests: TESTS, gRuns: G_RUNS, gCapS: G_CAP_S, machineStart: machine() };
const out = MERGE ? JSON.parse(readFileSync(RES, 'utf8'))
  : { date: run.date, node: process.version, nG: N_G, nC: N_C, workerConcurrency: CONC, reviewTimeoutS: REVIEW_S, candidates: {} };
if (MERGE) (out.reruns ??= []).push(run);
const save = () => {
  if (MERGE) Object.assign(run, { totalSeconds: Math.round((now() - T0) / 1000), machineEnd: machine() }); else out.totalSeconds = Math.round((now() - T0) / 1000);
  writeFileSync(RES, JSON.stringify(out, null, 2));
  writeFileSync(join(ROOT, 'results/RESULTS.md'), toMarkdown(out));
};
for (const cand of CANDS) {
  const r = await runCandidate(cand); const old = out.candidates[cand];
  // merge: tests re-run replace the old ones, the others are kept; footprint and info are the fresh ones
  out.candidates[cand] = MERGE && old ? { ...old, ...r, error: r.error, tests: { ...old.tests, ...r.tests } } : r;
  save();
}
await pool.end();
log(`done in ${Math.round((now() - T0) / 1000)} s`);
process.exit(0);
