// Test workflows (b..g) on the pg-boss mini-engine.
import { steps as S } from '../steps.js';
import { area } from './area.js';

export const flows = {
  two: { first: 'step1', steps: {
    step1: async ({ run }) => ({ out: await S.step1(run), next: ['step2'] }),
    step2: async ({ run, input }) => ({ out: await S.step2(run, input.ms), end: 'completed' }),
  } },
  flaky: { first: 'flaky', steps: { flaky: async ({ run, input }) => ({ out: await S.flaky(run, input.fail), end: 'completed' }) } },
  fixme: { first: 'fixme', steps: { fixme: async ({ run }) => ({ out: await S.fixme(run), end: 'completed' }) } },
  review: { first: 'prepare', steps: {
    prepare: async ({ run, input }) => ({ out: await S.prepare(run), wait: { timeoutS: input.timeoutS, onSignal: 'apply', onTimeout: 'expired' } }),
    apply: async ({ run, signal }) => ({ out: await S.apply(run, signal), end: 'completed' }),
    expired: async ({ run }) => ({ out: await S.expired(run), end: 'expired' }),
  } },
  area,
};
