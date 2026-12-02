// Worker process: node src/worker.js <candidate> <queue> <workerId> <concurrency> [schedule]
import { makePool, now, sleep } from './common.js';

const [candidate, queue, workerId, conc = '10', sched = ''] = process.argv.slice(2);
const concurrency = Number(conc);
const { create } = await import(`./adapters/${candidate}.js`);
const adapter = await create();
const pool = makePool(concurrency + 2);

let lat = [];
setInterval(() => {
  if (lat.length) { process.send?.({ lat }); lat = []; }
}, 200).unref();

const log = (d) => pool.query('insert into execlog(candidate,test,key,worker) values ($1,$2,$3,$4)', [candidate, d.test, d.key, workerId]);
const effect = (d) => pool.query(
  `insert into effects(candidate,test,key) values ($1,$2,$3)
   on conflict (candidate,test,key) do update set n = effects.n + 1`, [candidate, d.test, d.key]);

async function handler(d) {
  switch (d.kind) {
    case 'perf': { const l = now() - d.t; lat.push(l); return; }
    case 'effect': return effect(d);
    case 'slow': await log(d); await sleep(d.ms); return effect(d);
    case 'flaky': {
      await log(d);
      const { rows } = await pool.query('select count(*)::int n from execlog where candidate=$1 and test=$2 and key=$3', [candidate, d.test, d.key]);
      if (rows[0].n <= d.fail) throw new Error(`flaky failure #${rows[0].n}`);
      return effect(d);
    }
    case 'fixme': {
      await log(d);
      const { rowCount } = await pool.query('select 1 from flags where candidate=$1 and key=$2', [candidate, d.key]);
      if (!rowCount) throw new Error('bug not fixed yet');
      return effect(d);
    }
    case 'tick': return log({ test: 'e', key: 'tick' });
    case 'delayed': await log(d); return effect(d);
    default: throw new Error(`unknown kind ${d.kind}`);
  }
}

if (sched) await adapter.schedule(queue, 10);
await adapter.work(queue, handler, { concurrency });
process.send?.({ ready: true });

process.on('disconnect', () => process.exit(1)); // parent gone: do not linger
process.on('SIGTERM', async () => {
  await Promise.race([adapter.close(), sleep(5000)]);
  process.exit(0);
});
