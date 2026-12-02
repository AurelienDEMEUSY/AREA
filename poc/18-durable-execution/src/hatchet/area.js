// AREA run (trigger -> condition -> 2 reactions) as a Hatchet DAG workflow: each task is persisted by the engine.
import { steps as S } from '../steps.js';
import { hatchet } from './hatchet.js';

export function areaWorkflow() {
  const wf = hatchet().workflow({ name: 'area' });
  const trigger = wf.task({ name: 'trigger', retries: 2, fn: ({ run, value }) => S.trigger(run, value) });
  const condition = wf.task({ name: 'condition', parents: [trigger], retries: 2,
    fn: async ({ run }, ctx) => ({ pass: await S.condition(run, await ctx.parentOutput(trigger)) }) });
  for (const [name, fn] of [['reactionA', S.reactionA], ['reactionB', S.reactionB]]) {
    wf.task({ name, parents: [condition], retries: 2, fn: async ({ run }, ctx) =>
      ((await ctx.parentOutput(condition)).pass ? { r: await fn(run, await ctx.parentOutput(trigger)) } : { skipped: true }) });
  }
  return wf;
}
