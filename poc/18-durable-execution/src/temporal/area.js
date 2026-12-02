// AREA run (trigger -> condition -> 2 reactions) as a Temporal workflow; steps are activities (activities.js).
import { proxyActivities } from '@temporalio/workflow';

const a = proxyActivities({ startToCloseTimeout: '10s', retry: { initialInterval: '1s', backoffCoefficient: 2, maximumAttempts: 3 } });

export async function area({ run, value }) {
  const payload = await a.trigger(run, value);
  if (!(await a.condition(run, payload))) return 'skipped';
  await Promise.all([a.reactionA(run, payload), a.reactionB(run, payload)]);
  return 'done';
}
