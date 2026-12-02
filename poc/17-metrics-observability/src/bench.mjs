// Banc PoC 17 : 3 modes × 2 instances de l'app + sql_exporter, scrapés par Prometheus 3 et lus par Grafana.
// Mesure la divergence des compteurs (2 répliques + redémarrage), la latence de scrape, l'immuabilité et le tableau de bord.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';

const PG = (u, p) => `postgres://${u}:${p}@127.0.0.1:48010/area`;
const PROM = 'http://127.0.0.1:48013';
const GRAFANA = 'http://127.0.0.1:48014';
const SQLEXP = 'http://127.0.0.1:48015/metrics';
const MODES = { pgscrape: [48021, 48022], promclient: [48023, 48024], otel: [48025, 48026] };
const JOBS = { pgscrape: 'area-pgscrape', promclient: 'area-promclient', otel: 'area-otel', sqlexporter: 'area-sqlexporter' };
const admin = new pg.Pool({ connectionString: PG('postgres', 'poc') });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { started_at: new Date().toISOString() };
const procs = {};

async function waitHttp(url, ms = 60000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(250)) {
    try { if ((await fetch(url)).ok) return; } catch {}
  }
  throw new Error(`timeout ${url}`);
}
function start(mode, port) {
  procs[port] = spawn(process.execPath, [new URL('./app.mjs', import.meta.url).pathname], { env: { ...process.env, MODE: mode, PORT: String(port), PG_URL: PG('area_app', 'poc-app') }, stdio: ['ignore', 'inherit', 'inherit'] });
  return waitHttp(`http://127.0.0.1:${port}/stats?from=now`);
}
async function stop(port) {
  const p = procs[port];
  const exited = new Promise((r) => p.once('exit', r));
  p.kill('SIGTERM');
  await exited;
}
const scrapeText = async (url) => (await fetch(url)).text();
const runsTotal = (text) => text.split('\n').filter((l) => /^area_runs_total[{ ]/.test(l)).reduce((s, l) => s + Number(l.trim().split(/\s+/).at(-1)), 0);
async function promQuery(q) {
  const r = await (await fetch(`${PROM}/api/v1/query?query=${encodeURIComponent(q)}`)).json();
  if (r.status !== 'success') return { error: r.error };
  return r.data.result.map((x) => ({ labels: x.metric, value: Number(x.value[1]) }));
}
const one = async (q) => (await promQuery(q))[0]?.value ?? null;
const dbOne = async (sql, p = []) => Object.values((await admin.query(sql, p)).rows[0])[0];

// ---------------------------------------------------------------- démarrage
for (const [mode, ports] of Object.entries(MODES)) for (const port of ports) await start(mode, port);
await waitHttp(SQLEXP);
const tTargets = Date.now();
let targets;
for (let i = 0; i < 120; i++) {
  targets = (await (await fetch(`${PROM}/api/v1/targets`)).json()).data.activeTargets;
  if (targets.length === 7 && targets.every((t) => t.health === 'up')) break;
  await sleep(500);
}
out.prometheus_targets = targets.map((t) => ({ job: t.labels.job, instance: t.labels.instance, health: t.health, lastError: t.lastError, scrapeDurationS: t.lastScrapeDuration }));
out.targets_up_after_s = (Date.now() - tTargets) / 1000;
await sleep(5000); // au moins 2 scrapes avant les runs
const runsStartedAt = (await admin.query('SELECT now() AS t')).rows[0].t;
const seeded = Number(await dbOne(`SELECT count(*) FROM executions WHERE status <> 'running'`));

// ---------------------------------------------------------------- runs : 120 sur l'instance A, 80 sur B, pour chaque mode
const executed = {};
async function fire(port, n) {
  let i = 0;
  const worker = async () => {
    for (let k; (k = i++) < n;) {
      const area = 1 + (k % 20);
      const fail = area === 7 ? k % 2 === 0 : k % 19 === 0;
      const r = await fetch(`http://127.0.0.1:${port}/run?area=${area}&fail=${fail ? 1 : 0}`, { method: 'POST' });
      if (!r.ok) throw new Error(await r.text());
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  executed[port] = n;
}
const tRuns = Date.now();
await Promise.all(Object.values(MODES).flatMap(([a, b]) => [fire(a, 120), fire(b, 80)]));
out.runs = { per_instance: executed, seconds: (Date.now() - tRuns) / 1000, seeded_finished_runs: seeded };
await sleep(6000);

async function snapshot(phase) {
  const db = {
    total: Number(await dbOne(`SELECT count(*) FROM executions WHERE status <> 'running'`)),
    since_start: Number(await dbOne(`SELECT count(*) FROM executions WHERE status <> 'running' AND finished_at >= $1`, [runsStartedAt])),
    top_failing_all_time: Number(await dbOne(`SELECT area_id FROM executions WHERE status = 'failed' GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`)),
    top_failing_since_start: Number(await dbOne(`SELECT area_id FROM executions WHERE status = 'failed' AND finished_at >= $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`, [runsStartedAt])),
  };
  const web = await (await fetch(`http://127.0.0.1:48021/stats`)).json(); // vue web, même table
  const res = { db, web_stats_all_time: web, modes: {} };
  const win = `${Math.ceil((Date.now() - new Date(runsStartedAt).getTime()) / 1000) + 10}s`;
  for (const [mode, job] of Object.entries(JOBS)) {
    const sel = `{job="${job}"}`;
    const r = {
      scrape_direct: mode === 'sqlexporter' ? { exporter: runsTotal(await scrapeText(SQLEXP)) }
        : Object.fromEntries(await Promise.all(MODES[mode].map(async (p, i) => [i ? 'B' : 'A', runsTotal(await scrapeText(`http://127.0.0.1:${p}/metrics`))]))),
      promql_sum: await one(`sum(area_runs_total${sel})`),
      promql_max_dedup: await one(`sum(max by (area_id, status) (area_runs_total${sel}))`),
      promql_increase_sum: await one(`sum(increase(area_runs_total${sel}[${win}]))`),
      promql_increase_max_dedup: await one(`sum(max by (area_id, status) (increase(area_runs_total${sel}[${win}])))`),
      promql_top_failing: (await promQuery(`topk(1, sum by (area_id) (area_runs_total{job="${job}",status="failed"}))`))[0]?.labels.area_id ?? null,
    };
    res.modes[mode] = r;
  }
  res.window = win;
  out[phase] = res;
}
await snapshot('before_restart');

// ---------------------------------------------------------------- redémarrage de l'instance A de chaque mode
for (const [mode, [a]] of Object.entries(MODES)) { await stop(a); await start(mode, a); }
await sleep(6000);
await snapshot('after_restart');

// ---------------------------------------------------------------- échantillons d'exposition
for (const [mode, [a]] of Object.entries(MODES)) writeFileSync(`results/logs/metrics-${mode}.txt`, (await scrapeText(`http://127.0.0.1:${a}/metrics`)).split('\n').slice(0, 40).join('\n'));
writeFileSync('results/logs/metrics-sqlexporter.txt', (await scrapeText(SQLEXP)).split('\n').filter((l) => /area_run_duration|^# (HELP|TYPE) area/.test(l)).join('\n'));

// ---------------------------------------------------------------- latence de scrape (200k+ exécutions)
// Prometheus est mis en pause pendant la mesure (ses scrapes toutes les 2 s lanceraient les mêmes requêtes en parallèle).
// Les cibles sont interrogées en alternance, après 5 requêtes de chauffe chacune.
async function latency(urls, n = 50) {
  const ts = Object.fromEntries(Object.keys(urls).map((k) => [k, []])); const bytes = {};
  for (let i = -5; i < n; i++) for (const [k, url] of Object.entries(urls)) {
    const t = performance.now(); bytes[k] = (await scrapeText(url)).length;
    if (i >= 0) ts[k].push(performance.now() - t);
  }
  return Object.fromEntries(Object.entries(ts).map(([k, v]) => { v.sort((a, b) => a - b);
    return [k, { p50_ms: +v[Math.floor(n * 0.5)].toFixed(1), p95_ms: +v[Math.floor(n * 0.95)].toFixed(1), bytes: bytes[k] }]; }));
}
const RUNS_SQL = `SELECT area_id, status, count(*) FROM executions WHERE status <> 'running' GROUP BY 1, 2`;
const HIST_SQL = `SELECT count(*) FILTER (WHERE duration_s <= 0.5), count(*), sum(duration_s) FROM executions WHERE status <> 'running'`;
async function explain(sql) { // médiane de 5 EXPLAIN ANALYZE
  const runs = [];
  for (let i = 0; i < 5; i++) runs.push((await admin.query(`EXPLAIN (ANALYZE, FORMAT JSON) ${sql}`)).rows[0]['QUERY PLAN'][0]);
  runs.sort((a, b) => a['Execution Time'] - b['Execution Time']);
  const nodes = []; const walk = (n) => { nodes.push(n['Node Type'] + (n['Index Name'] ? ` (${n['Index Name']})` : '')); (n.Plans ?? []).forEach(walk); };
  walk(runs[2].Plan);
  return { execution_ms: runs[2]['Execution Time'], nodes };
}
const { execSync } = await import('node:child_process');
execSync('docker pause poc-17-prometheus');
const SCRAPE = { pgscrape: 'http://127.0.0.1:48021/metrics', promclient: 'http://127.0.0.1:48023/metrics', otel: 'http://127.0.0.1:48025/metrics', sqlexporter: SQLEXP };
out.explain = { no_index: { runs: await explain(RUNS_SQL), hist: await explain(HIST_SQL) } };
out.latency = { no_index: await latency(SCRAPE) };
await admin.query(`CREATE INDEX executions_metrics_idx ON executions (area_id, status) INCLUDE (duration_s) WHERE status <> 'running'`);
await admin.query('VACUUM ANALYZE executions');
out.explain.with_index = { runs: await explain(RUNS_SQL), hist: await explain(HIST_SQL) };
out.latency.with_index = await latency({ pgscrape: SCRAPE.pgscrape, sqlexporter: SQLEXP });
execSync('docker unpause poc-17-prometheus');
out.executions_rows = Number(await dbOne('SELECT count(*) FROM executions'));

// ---------------------------------------------------------------- immuabilité des runs terminés
const ROLES = { area_app: 'poc-app', postgres: 'poc', area_append_only: 'poc-ao' };
const FIN = `(SELECT min(id) FROM executions WHERE status = 'failed')`;
const tests = [
  ['area_app', 'refused', 'UPDATE d\'un run terminé', [`UPDATE executions SET status = 'succeeded' WHERE id = ${FIN}`]],
  ['area_app', 'refused', 'DELETE d\'un run terminé', [`DELETE FROM executions WHERE id = ${FIN}`]],
  ['area_app', 'refused', 'TRUNCATE executions', ['TRUNCATE executions']],
  ['area_app', 'refused', 'désactiver le trigger', ['ALTER TABLE executions DISABLE TRIGGER executions_immutable']],
  ['area_app', 'accepted', 'cycle normal running → succeeded', [`INSERT INTO executions (area_id, user_id, status) VALUES (1, 1, 'running')`,
    `UPDATE executions SET status = 'succeeded', finished_at = now() WHERE id = (SELECT max(id) FROM executions WHERE status = 'running')`]],
  ['postgres', 'refused', 'UPDATE d\'un run terminé (superutilisateur propriétaire)', [`UPDATE executions SET error = NULL WHERE id = ${FIN}`]],
  ['postgres', 'refused', 'TRUNCATE (superutilisateur propriétaire)', ['TRUNCATE executions']],
  ['postgres', 'accepted', 'contournement : DISABLE TRIGGER puis UPDATE (annulé par ROLLBACK)', ['BEGIN', 'ALTER TABLE executions DISABLE TRIGGER executions_immutable', `UPDATE executions SET error = 'x' WHERE id = ${FIN}`, 'ROLLBACK']],
  ['area_append_only', 'refused', 'variante REVOKE : UPDATE d\'un run terminé', [`UPDATE executions SET status = 'succeeded' WHERE id = ${FIN}`]],
  ['area_append_only', 'refused', 'variante REVOKE : cycle running → succeeded (bloqué aussi)', [`INSERT INTO executions (area_id, user_id, status) VALUES (1, 1, 'running')`,
    `UPDATE executions SET status = 'succeeded', finished_at = now() WHERE id = (SELECT max(id) FROM executions WHERE status = 'running')`]],
];
out.immutability = [];
for (const [role, expect, what, stmts] of tests) {
  const c = new pg.Client({ connectionString: PG(role, ROLES[role]) });
  await c.connect();
  let outcome = 'accepted', error = null;
  try { for (const s of stmts) await c.query(s); } catch (e) { outcome = 'refused'; error = e.message; await c.query('ROLLBACK').catch(() => {}); }
  await c.end();
  out.immutability.push({ role, what, expect, outcome, pass: outcome === expect, error });
}
out.finished_row_unchanged = await dbOne(`SELECT status = 'failed' AND error = 'reaction: HTTP 500' FROM executions WHERE id = ${FIN}`);

// ---------------------------------------------------------------- Grafana : provisionnement et requêtes des panneaux
const auth = { authorization: 'Basic ' + Buffer.from('admin:poc').toString('base64'), 'content-type': 'application/json' };
await waitHttp(`${GRAFANA}/api/health`);
const health = await (await fetch(`${GRAFANA}/api/health`)).json();
const dash = await fetch(`${GRAFANA}/api/dashboards/uid/area-runs`); // anonyme (Viewer) : aucune connexion manuelle
const dashJson = dash.ok ? await dash.json() : null;
out.grafana = { version: health.version, dashboard_http: dash.status, provisioned: dashJson?.meta?.provisioned ?? false, panels: [] };
const file = JSON.parse(readFileSync('grafana/dashboards/area-runs.json', 'utf8'));
for (const p of file.panels) {
  const t = p.targets[0];
  const body = { from: 'now-15m', to: 'now', queries: [{ refId: 'A', datasource: { uid: 'prom' }, expr: t.expr, instant: t.instant, range: t.range, intervalMs: 15000, maxDataPoints: 100, legendFormat: t.legendFormat }] };
  const r = await fetch(`${GRAFANA}/api/ds/query`, { method: 'POST', headers: auth, body: JSON.stringify(body) });
  const j = await r.json();
  const frames = j.results?.A?.frames ?? [];
  const series = frames.map((f) => ({ labels: f.schema.fields[1]?.labels ?? {}, last: f.data.values[1]?.at(-1) ?? null }));
  out.grafana.panels.push({ title: p.title, http: r.status, error: j.results?.A?.error ?? null, series: series.slice(0, 5), has_data: series.some((s) => s.last !== null && !Number.isNaN(s.last)) });
}
out.db_truth_15m = Number(await dbOne(`SELECT count(*) FROM executions WHERE status <> 'running' AND finished_at >= now() - interval '15 minutes'`));
out.db_failed_15m_top = await dbOne(`SELECT area_id FROM executions WHERE status = 'failed' AND finished_at >= now() - interval '15 minutes' GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`);

writeFileSync('results/raw/bench.json', JSON.stringify(out, null, 2));
for (const p of Object.values(procs)) p.kill('SIGTERM');
await admin.end();
console.log('bench OK');
