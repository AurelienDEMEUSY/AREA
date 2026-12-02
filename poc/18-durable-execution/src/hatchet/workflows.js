import { Or, SleepCondition, UserEventCondition } from '@hatchet-dev/typescript-sdk/v1';
import { steps as S } from '../steps.js';
import { areaWorkflow } from './area.js';
import { hatchet } from './hatchet.js';

const RETRY = { retries: 2, backoff: { factor: 2, maxSeconds: 10 } }; // 3 attempts
// finds the event payload's `value` whatever the nesting of ctx.waitFor's result ({CREATE:{label:{id:payload}}}...)
const findValue = (o) => (o && typeof o === 'object' ? ('value' in o ? o.value : Object.values(o).map(findValue).find((v) => v !== undefined)) : undefined);

let wfs;
export function workflows() {
  if (wfs) return wfs;
  const hc = hatchet();
  const two = hc.workflow({ name: 'two' });
  const s1 = two.task({ name: 'step1', fn: async ({ run }) => ({ r: await S.step1(run) }) });
  two.task({ name: 'step2', parents: [s1], fn: async ({ run, ms }) => ({ r: await S.step2(run, ms) }) });

  const flaky = hc.task({ name: 'flaky', ...RETRY, fn: async ({ run, fail }) => ({ r: await S.flaky(run, fail) }) });
  const fixme = hc.task({ name: 'fixme', ...RETRY, fn: async ({ run }) => ({ r: await S.fixme(run) }) });

  const review = hc.workflow({ name: 'review' });
  const prepare = review.task({ name: 'prepare', fn: async ({ run }) => ({ r: await S.prepare(run) }) });
  const decide = review.durableTask({ name: 'decide', parents: [prepare], executionTimeout: '10m', fn: async ({ run, timeoutS }, ctx) => {
    const res = await ctx.waitFor(Or(new SleepCondition(`${timeoutS}s`, 'timeout'), new UserEventCondition('area:review', `input.run == '${run}'`, 'review')));
    const value = findValue(res);
    return { value: value ?? null, raw: JSON.stringify(res).slice(0, 300) };
  } });
  review.task({ name: 'finish', parents: [decide], fn: async ({ run }, ctx) => {
    const { value } = await ctx.parentOutput(decide);
    return value != null ? { outcome: 'approved', r: await S.apply(run, value) } : { outcome: 'expired', r: await S.expired(run) };
  } });

  return (wfs = { two, flaky, fixme, review, area: areaWorkflow() });
}
