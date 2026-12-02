import { DBOS } from '@dbos-inc/dbos-sdk';
import { PG_URL } from '../common.js';
import { steps as S } from '../steps.js';
import './area.js';

export const QUEUE = 'area';
const RETRY = { retriesAllowed: true, maxAttempts: 3, intervalSeconds: 1, backoffRate: 2 };
const step = (name, fn, cfg) => DBOS.runStep(fn, { name, ...cfg });

DBOS.registerWorkflow(async ({ run, ms }) => {
  await step('step1', () => S.step1(run));
  await step('step2', () => S.step2(run, ms));
}, { name: 'two' });
DBOS.registerWorkflow(({ run, fail }) => step('flaky', () => S.flaky(run, fail), RETRY), { name: 'flaky' });
DBOS.registerWorkflow(({ run }) => step('fixme', () => S.fixme(run), RETRY), { name: 'fixme' });
DBOS.registerWorkflow(async ({ run, timeoutS }) => {
  await step('prepare', () => S.prepare(run));
  const value = await DBOS.recv('review', timeoutS); // durable: the deadline is stored, survives a restart
  if (value !== null) { await step('apply', () => S.apply(run, value)); return 'approved'; }
  await step('expired', () => S.expired(run));
  return 'expired';
}, { name: 'review' });

export async function start({ id, conc }) {
  // executorID: DBOS only recovers, at launch, the PENDING workflows of its own executor id (test b)
  DBOS.setConfig({ name: 'poc18', systemDatabaseUrl: PG_URL, executorID: id, runAdminServer: false, logLevel: 'warn' });
  await DBOS.launch();
  // minPollingIntervalMs 100 instead of 1000 (default) so that queue latency is comparable with the others
  await DBOS.registerQueue(QUEUE, { workerConcurrency: conc, minPollingIntervalMs: 100, onConflict: 'always_update' });
  return { close: () => DBOS.shutdown() };
}
