// AREA run (trigger -> condition -> 2 reactions) as an Inngest function; each step.run is memoized by the server.
import { steps as S } from '../steps.js';
import { inngest } from './inngest.js';

export const area = inngest.createFunction({ id: 'area', triggers: [{ event: 'area/area' }], retries: 2 }, async ({ event, step }) => {
  const { run, value } = event.data;
  const payload = await step.run('trigger', () => S.trigger(run, value));
  if (!(await step.run('condition', () => S.condition(run, payload)))) return 'skipped';
  await Promise.all([step.run('reactionA', () => S.reactionA(run, payload)), step.run('reactionB', () => S.reactionB(run, payload))]);
  return 'done';
});
