// (1) @prometheus-io/client + collecteur maison : les métriques sont CALCULÉES AU SCRAPE depuis la table executions.
// Aucun compteur en mémoire : chaque instance renvoie la vérité de la base (même valeur sur toutes les répliques).
import client from '@prometheus-io/client';

const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
const RUNS = `SELECT area_id::text, status, count(*)::float8 AS n FROM executions WHERE status <> 'running' GROUP BY 1, 2`;
const HIST = `SELECT ${BUCKETS.map((b, i) => `count(*) FILTER (WHERE duration_s <= ${b})::float8 AS b${i}`).join(', ')},
                     count(*)::float8 AS n, coalesce(sum(duration_s), 0) AS s FROM executions WHERE status <> 'running'`;

export function create(pool) {
  const registry = new client.Registry();
  let pending = null; // une seule paire de requêtes par scrape, partagée par les deux métriques
  const load = () => (pending ??= Promise.all([pool.query(RUNS), pool.query(HIST)]).finally(() => { pending = null; }));

  registry.registerMetric({
    name: 'area_runs_total',
    async get() {
      const [runs] = await load();
      return { name: this.name, help: 'Runs terminés (lus dans executions)', type: 'counter',
        values: runs.rows.map((r) => ({ labels: { area_id: r.area_id, status: r.status }, value: r.n })) };
    },
  });
  registry.registerMetric({
    name: 'area_run_duration_seconds',
    async get() {
      const [, { rows: [h] }] = await load();
      const n = 'area_run_duration_seconds';
      return { name: n, help: 'Durée des runs terminés (lue dans executions)', type: 'histogram', values: [
        ...BUCKETS.map((b, i) => ({ metricName: `${n}_bucket`, labels: { le: b }, value: h[`b${i}`] })),
        { metricName: `${n}_bucket`, labels: { le: '+Inf' }, value: h.n },
        { metricName: `${n}_sum`, value: h.s },
        { metricName: `${n}_count`, value: h.n },
      ] };
    },
  });
  return { contentType: registry.contentType, metrics: () => registry.metrics() };
}
