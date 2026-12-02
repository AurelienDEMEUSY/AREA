// Deterministic workflow code (bundled and sandboxed by the Temporal worker). Side effects live in activities.
import { condition, defineSignal, proxyActivities, setHandler } from '@temporalio/workflow';
export { area } from './area.js';

// startToCloseTimeout 10 s = crash detection delay for a killed worker (same order as pg-boss heartbeat 10 s)
const a = proxyActivities({ startToCloseTimeout: '10s', retry: { initialInterval: '1s', backoffCoefficient: 2, maximumAttempts: 3 } });
export const reviewSignal = defineSignal('review');

export async function two({ run, ms }) { await a.step1(run); await a.step2(run, ms); }
export async function flaky({ run, fail }) { await a.flaky(run, fail); }
export async function fixme({ run }) { await a.fixme(run); }
export async function review({ run, timeoutS }) {
  let value;
  setHandler(reviewSignal, (v) => { value = v; });
  await a.prepare(run);
  if (await condition(() => value !== undefined, `${timeoutS}s`)) { await a.apply(run, value); return 'approved'; }
  await a.expired(run);
  return 'expired';
}
