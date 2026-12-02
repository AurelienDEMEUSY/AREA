// Complementary measure (not in run.sh): Temporal dev server throughput, file-backed SQLite vs in-memory SQLite.
// Usage: start a dev server on 127.0.0.1:50020 (see README), then: N=2000 node src/bench-temporal.js
import { fork } from 'node:child_process';
import { initAppSchema, makePool, pmap, sleep } from './common.js';

const N = Number(process.env.N ?? 2000);
const pool = makePool(2);
await initAppSchema(pool);
const A = await import('./temporal/client.js');
await A.setup();
let C;
for (let i = 0; i < 30 && !C; i++) { try { const c = await A.connect(); await c.ready(); C = c; } catch { await sleep(1000); } }
const w = fork(new URL('./worker.js', import.meta.url).pathname, ['temporal', 'bench', '20'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
await new Promise((r) => w.on('message', (m) => m.ready && r()));
const tag = Date.now().toString(36);
const t0 = Date.now();
await pmap(Array.from({ length: N }, (_, i) => i), 50, (i) => C.start('two', `${tag}-x-${i}`, { ms: 0 }));
const startMs = Date.now() - t0;
while ((await pool.query(`select count(*)::int n from execlog where run like $1 and step='step2-done'`, [`${tag}-x-%`])).rows[0].n < N) await sleep(200);
const ms = Date.now() - t0;
console.log(JSON.stringify({ workflows: N, startMs, totalMs: ms, workflowsPerS: Math.round(N / (ms / 1000)) }));
w.kill('SIGKILL');
process.exit(0);
