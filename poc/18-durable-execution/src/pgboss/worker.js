import { makePool } from '../common.js';
import { createBoss, work } from './engine.js';
import { flows } from './flows.js';

export async function start({ conc }) {
  const boss = await createBoss(conc + 4);
  await work(boss, makePool(conc + 4), flows, conc);
  return { close: () => boss.stop({ graceful: true, timeout: 3000 }) };
}
