// AREA run (trigger -> condition -> 2 reactions) on the pg-boss mini-engine (engine.js is counted separately).
import { steps as S } from '../steps.js';

export const area = {
  first: 'trigger',
  steps: {
    trigger: async ({ run, input }) => ({ out: await S.trigger(run, input.value), next: ['condition'] }),
    condition: async ({ run, state }) => {
      const pass = await S.condition(run, state.trigger);
      return pass ? { out: true, next: ['reactionA', 'reactionB'] } : { out: false, end: 'completed' };
    },
    reactionA: async ({ run, state }) => ({ out: await S.reactionA(run, state.trigger), end: 'completed', join: ['reactionA', 'reactionB'] }),
    reactionB: async ({ run, state }) => ({ out: await S.reactionB(run, state.trigger), end: 'completed', join: ['reactionA', 'reactionB'] }),
  },
};
