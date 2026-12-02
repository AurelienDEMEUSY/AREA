// Step bodies shared by every engine (worker side). Each step writes to the app's execlog,
// so duplicate executions and timings are visible from the driver whatever the engine.
import { makePool, sleep } from './common.js';

const CAND = process.env.POC_CAND;
const WORKER = process.env.POC_WORKER;
const pool = makePool(Number(process.env.POC_CONC ?? 10) + 4);

const log = (run, step, detail = null) =>
  pool.query('insert into execlog(candidate,run,step,detail,worker) values ($1,$2,$3,$4,$5)', [CAND, run, step, detail, WORKER]);
const count = async (run, step) =>
  (await pool.query('select count(*)::int n from execlog where candidate=$1 and run=$2 and step=$3', [CAND, run, step])).rows[0].n;

export const steps = {
  async step1(run) { await log(run, 'step1'); return 'ok'; },
  async step2(run, ms = 0) {
    await log(run, 'step2');
    if (ms) await sleep(ms);
    await log(run, 'step2-done');
    return 'ok';
  },
  // fails `fail` times, then succeeds (each attempt is logged with its timestamp: observed backoff)
  async flaky(run, fail) {
    await log(run, 'attempt');
    if ((await count(run, 'attempt')) <= fail) throw new Error('flaky failure');
    await log(run, 'flaky-ok');
    return 'ok';
  },
  // fails until a human "fixes the bug" (row in flags), then replay must succeed
  async fixme(run) {
    await log(run, 'attempt');
    const { rowCount } = await pool.query('select 1 from flags where candidate=$1 and run=$2', [CAND, run]);
    if (!rowCount) throw new Error('bug not fixed yet');
    await log(run, 'fixme-ok');
    return 'ok';
  },
  async prepare(run) { await log(run, 'prepare'); return 'draft'; },
  async apply(run, value) { await log(run, 'apply', String(value)); return 'applied'; },
  async expired(run) { await log(run, 'expired'); return 'expired'; },
  // AREA run (h): trigger -> condition -> 2 reactions
  async trigger(run, value) { await log(run, 'trigger', String(value)); return { value }; },
  async condition(run, payload) { await log(run, 'condition'); return payload.value > 10; },
  async reactionA(run, payload) { await log(run, 'reactionA', String(payload.value)); return 'A'; },
  async reactionB(run, payload) { await log(run, 'reactionB', String(payload.value)); return 'B'; },
};
