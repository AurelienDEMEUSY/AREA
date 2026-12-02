// Exécute UNE cellule (moteur × payload) dans un processus isolé : le canari globalThis.__pwned
// d'une cellule ne contamine pas les autres ; boucle infinie ou OOM ne tuent que ce processus.
import { engines } from './engines.mjs';
import { corpus, dataFor, declared } from './corpus.mjs';

const [engine, payloadId] = process.argv.slice(2);
const payload = corpus.find((p) => p.id === payloadId);
globalThis.__pwned = 0;
const t0 = performance.now();
let output = null;
let error = null;
try {
  const render = engines[engine].compile(payload.template, declared);
  output = String(await render(dataFor(payload)));
} catch (e) {
  error = `${e?.name ?? 'Error'}: ${String(e?.message ?? e).slice(0, 200)}`;
}
const ms = performance.now() - t0;
process.send({ output, error, ms, pwned: globalThis.__pwned === 1 }, () => process.exit(0));
