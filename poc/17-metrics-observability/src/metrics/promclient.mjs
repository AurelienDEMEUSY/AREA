// (2) prom-client classique : compteurs et histogramme EN MÉMOIRE, incrémentés à la fin de chaque run.
import client from 'prom-client';
const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];

export function create() {
  const registry = new client.Registry();
  const runs = new client.Counter({ name: 'area_runs_total', help: 'Runs terminés', labelNames: ['area_id', 'status'], registers: [registry] });
  const dur = new client.Histogram({ name: 'area_run_duration_seconds', help: 'Durée des runs', buckets: BUCKETS, registers: [registry] });
  return {
    onRunFinished({ areaId, status, seconds }) { runs.inc({ area_id: String(areaId), status }); dur.observe(seconds); },
    contentType: registry.contentType,
    metrics: () => registry.metrics(),
  };
}
