// Débit pour une substitution typique à 3 clés. Gabarit compilé une fois (cache), puis rendu en boucle.
import { engines, engineNames } from './engines.mjs';
import { declared, baseData } from './corpus.mjs';

const TPL = 'Bonjour {{ trigger.from }}, sujet : {{ trigger.subject }}, fichier {{ node_2.file_id }}';
const DURATION_MS = Number(process.env.BENCH_MS ?? 1000);

async function measure(fn) {
  for (let i = 0; i < 200; i++) await fn(); // chauffe
  let n = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < DURATION_MS) {
    for (let i = 0; i < 100; i++) await fn();
    n += 100;
  }
  return Math.round(n / ((performance.now() - t0) / 1000));
}

export async function runBench() {
  const data = baseData();
  const out = [];
  for (const name of engineNames) {
    const e = engines[name];
    const render = e.compile(TPL, declared);
    const expected = 'Bonjour alice@example.com, sujet : Rapport mensuel, fichier file-42';
    const got = await render(data);
    if (got !== expected) throw new Error(`${name}: sortie inattendue ${got}`);
    out.push({
      engine: name,
      renderOpsPerSec: await measure(() => render(data)),
      compileAndRenderOpsPerSec: await measure(() => e.compile(TPL, declared)(data)),
    });
  }
  return { template: TPL, durationMsPerMeasure: DURATION_MS, node: process.version, results: out };
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(await runBench(), null, 2));
