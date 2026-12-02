// (3) SDK OpenTelemetry metrics + exportateur Prometheus (pull), compteurs EN MÉMOIRE.
import { MeterProvider } from '@opentelemetry/sdk-metrics';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];

export function create() {
  const exporter = new PrometheusExporter({ preventServerStart: true });
  const meter = new MeterProvider({ readers: [exporter] }).getMeter('area');
  const runs = meter.createCounter('area_runs', { description: 'Runs terminés' });
  const dur = meter.createHistogram('area_run_duration_seconds', { description: 'Durée des runs', advice: { explicitBucketBoundaries: BUCKETS } });
  return {
    onRunFinished({ areaId, status, seconds }) { runs.add(1, { area_id: String(areaId), status }); dur.record(seconds); },
    handle: (req, res) => exporter.getMetricsRequestHandler(req, res),
  };
}
