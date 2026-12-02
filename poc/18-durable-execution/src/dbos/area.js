// AREA run (trigger -> condition -> 2 reactions) as a DBOS workflow: every step is checkpointed in PostgreSQL.
import { DBOS } from '@dbos-inc/dbos-sdk';
import { steps as S } from '../steps.js';

export const area = DBOS.registerWorkflow(async ({ run, value }) => {
  const payload = await DBOS.runStep(() => S.trigger(run, value), { name: 'trigger' });
  if (!(await DBOS.runStep(() => S.condition(run, payload), { name: 'condition' }))) return 'skipped';
  await Promise.all([
    DBOS.runStep(() => S.reactionA(run, payload), { name: 'reactionA' }),
    DBOS.runStep(() => S.reactionB(run, payload), { name: 'reactionB' }),
  ]);
  return 'done';
}, { name: 'area' });
