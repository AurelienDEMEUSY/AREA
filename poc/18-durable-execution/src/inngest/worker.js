import { connect } from 'inngest/connect';
import { steps as S } from '../steps.js';
import { area } from './area.js';
import { inngest } from './inngest.js';

const fn = (id, handler) => inngest.createFunction({ id, triggers: [{ event: `area/${id}` }], retries: 2 }, handler); // 3 attempts per step
const functions = [
  area,
  fn('two', async ({ event: { data: { run, ms } }, step }) => { await step.run('step1', () => S.step1(run)); await step.run('step2', () => S.step2(run, ms)); }),
  fn('flaky', ({ event: { data: { run, fail } }, step }) => step.run('flaky', () => S.flaky(run, fail))),
  fn('fixme', ({ event: { data: { run } }, step }) => step.run('fixme', () => S.fixme(run))),
  fn('review', async ({ event: { data: { run, timeoutS } }, step }) => {
    await step.run('prepare', () => S.prepare(run));
    const ev = await step.waitForEvent('review', { event: 'area/review.decision', timeout: `${timeoutS}s`, if: `async.data.run == '${run}'` });
    if (ev) { await step.run('apply', () => S.apply(run, ev.data.value)); return 'approved'; }
    await step.run('expired', () => S.expired(run));
    return 'expired';
  }),
];

export async function start({ id, conc }) {
  const conn = await connect({ apps: [{ client: inngest, functions }], instanceId: id, maxWorkerConcurrency: conc,
    gatewayUrl: 'ws://127.0.0.1:50041/v0/connect', handleShutdownSignals: [] });
  return { close: () => conn.close() };
}
