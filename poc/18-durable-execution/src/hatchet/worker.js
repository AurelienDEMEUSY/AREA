import { hatchet } from './hatchet.js';
import { workflows } from './workflows.js';

export async function start({ id, conc }) {
  const worker = await hatchet().worker(id, { workflows: Object.values(workflows()), slots: conc, durableSlots: conc });
  worker.start(); // resolves only when the worker stops
  await worker.waitUntilReady(30000);
  return { close: () => worker.stop() };
}
