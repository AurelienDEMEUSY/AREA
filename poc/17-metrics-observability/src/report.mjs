// Agrège results/raw/{bench,meta}.json en results/results.json et results/RESULTS.md.
import { readFileSync, writeFileSync } from 'node:fs';

const b = JSON.parse(readFileSync('results/raw/bench.json', 'utf8'));
const meta = JSON.parse(readFileSync('results/raw/meta.json', 'utf8'));
const MODES = ['pgscrape', 'promclient', 'otel', 'sqlexporter'];
const label = { pgscrape: '(1) @prometheus-io/client, calcul au scrape (SQL)', promclient: '(2) prom-client, compteurs en mémoire', otel: '(3) OpenTelemetry SDK + exporteur Prometheus', sqlexporter: '(4) sql_exporter (aucun code)' };

// « Un seul magasin » : la valeur exposée (dédoublonnée par max) égale le compte en base, avant ET après redémarrage.
const single = Object.fromEntries(MODES.map((m) => [m, ['before_restart', 'after_restart'].every((ph) => b[ph].modes[m].promql_max_dedup === b[ph].db.total)]));
const results = { generated_at: new Date().toISOString(), meta, single_store: single, ...b };
writeFileSync('results/results.json', JSON.stringify(results, null, 2));

const f = (v) => (v === null || v === undefined ? '—' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 3 : 1)) : String(v));
const yn = (v) => (v ? 'oui' : '**non**');
const ph = (p) => MODES.map((m) => {
  const r = b[p].modes[m];
  const direct = Object.entries(r.scrape_direct).map(([k, v]) => `${k}=${f(v)}`).join(', ');
  return `| ${label[m]} | ${direct} | ${f(r.promql_sum)} | ${f(r.promql_max_dedup)} | ${f(r.promql_increase_sum)} | ${f(r.promql_increase_max_dedup)} | ${f(r.promql_top_failing)} |`;
}).join('\n');
const lat = (k) => b.latency[k];
const md = `# PoC 17 — résultats bruts (${results.generated_at.slice(0, 16)}Z)

Exécutions en base : ${b.executions_rows} (dont ${b.runs.seeded_finished_runs} runs historiques). Runs pendant le test : ${JSON.stringify(b.runs.per_instance)} en ${f(b.runs.seconds)} s. Durée totale : ${meta.total_s} s.

## Divergence (2 instances par mode, Prometheus scrape les deux)

Vérité en base avant redémarrage : **${b.before_restart.db.total}** runs terminés, dont ${b.before_restart.db.since_start} depuis le début du test ; AREA qui échoue le plus : ${b.before_restart.db.top_failing_all_time} (tout l'historique), ${b.before_restart.db.top_failing_since_start} (depuis le début du test). Vue web \`/stats\` : ${JSON.stringify(b.before_restart.web_stats_all_time)}.

| Mode | /metrics direct (A, B) | sum() | sum(max by) | sum(increase[${b.before_restart.window}]) | sum(max by(increase)) | AREA la plus en échec |
|---|---|---|---|---|---|---|
${ph('before_restart')}

Après redémarrage de l'instance A de chaque mode (base : **${b.after_restart.db.total}**, ${b.after_restart.db.since_start} depuis le début) :

| Mode | /metrics direct (A, B) | sum() | sum(max by) | sum(increase[${b.after_restart.window}]) | sum(max by(increase)) | AREA la plus en échec |
|---|---|---|---|---|---|---|
${ph('after_restart')}

Un seul magasin (valeur dédoublonnée = base, avant et après redémarrage) : ${MODES.map((m) => `${m} ${yn(single[m])}`).join(', ')}.

## Latence de scrape (50 requêtes par cible, en alternance, Prometheus en pause)

| Mode | Lignes de code/config | p50 sans index | p95 sans index | p50 avec index | p95 avec index | Taille réponse |
|---|---|---|---|---|---|---|
${MODES.map((m) => `| ${label[m]} | ${meta.loc[m]} | ${f(lat('no_index')[m]?.p50_ms)} ms | ${f(lat('no_index')[m]?.p95_ms)} ms | ${lat('with_index')[m] ? f(lat('with_index')[m].p50_ms) + ' ms' : 'n/a'} | ${lat('with_index')[m] ? f(lat('with_index')[m].p95_ms) + ' ms' : 'n/a'} | ${lat('no_index')[m]?.bytes} o |`).join('\n')}

Plans (EXPLAIN ANALYZE) : comptes par AREA ${f(b.explain.no_index.runs.execution_ms)} ms [${b.explain.no_index.runs.nodes.join(' > ')}] → ${f(b.explain.with_index.runs.execution_ms)} ms [${b.explain.with_index.runs.nodes.join(' > ')}] ; histogramme ${f(b.explain.no_index.hist.execution_ms)} ms [${b.explain.no_index.hist.nodes.join(' > ')}] → ${f(b.explain.with_index.hist.execution_ms)} ms [${b.explain.with_index.hist.nodes.join(' > ')}].

## Compatibilité Prometheus ${meta.prometheus}

${b.prometheus_targets.map((t) => `- ${t.job} ${t.instance} : ${t.health}${t.lastError ? ` (${t.lastError})` : ''}`).join('\n')}

## Grafana ${b.grafana.version} (provisionné : ${yn(b.grafana.provisioned)}, tableau de bord HTTP ${b.grafana.dashboard_http} en anonyme)

| Panneau | HTTP | Données | Valeurs |
|---|---|---|---|
${b.grafana.panels.map((p) => `| ${p.title} | ${p.http} | ${yn(p.has_data)} | ${p.error ?? p.series.map((s) => `${Object.values(s.labels).join(',') || '·'}=${f(s.last)}`).join(' ; ')} |`).join('\n')}

Base, 15 dernières minutes : ${b.db_truth_15m} runs terminés ; AREA la plus en échec : ${b.db_failed_15m_top}.

## Immuabilité des runs terminés (trigger + droits par colonne)

| Rôle | Action | Attendu | Obtenu | OK | Message |
|---|---|---|---|---|---|
${b.immutability.map((t) => `| ${t.role} | ${t.what} | ${t.expect} | ${t.outcome} | ${yn(t.pass)} | ${t.error ?? ''} |`).join('\n')}

Ligne visée intacte après les tests : ${yn(b.finished_row_unchanged)}.

## Versions

- PostgreSQL ${meta.postgres}, Node ${meta.node}, ${meta.sql_exporter}
- npm : ${Object.entries(meta.npm).map(([k, v]) => `${k} ${v}`).join(', ')}
- images : ${meta.image_digests.join(', ')}
`;
writeFileSync('results/RESULTS.md', md);
console.log(md);
