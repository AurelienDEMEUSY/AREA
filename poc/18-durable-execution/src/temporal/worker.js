import { NativeConnection, Worker } from '@temporalio/worker';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { steps } from '../steps.js';

export const ADDRESS = '127.0.0.1:50020';
export const BUNDLE = fileURLToPath(new URL('../../results/.temporal-bundle.js', import.meta.url));

export async function start({ id, conc }) {
  const connection = await NativeConnection.connect({ address: ADDRESS });
  const worker = await Worker.create({
    connection, namespace: 'default', taskQueue: 'area', identity: id, activities: steps,
    // pre-bundled once by the driver (client.setup) so that worker restarts do not pay the webpack build
    ...(existsSync(BUNDLE) ? { workflowBundle: { codePath: BUNDLE } } : { workflowsPath: fileURLToPath(new URL('./workflows.js', import.meta.url)) }),
    maxConcurrentActivityTaskExecutions: conc, maxConcurrentWorkflowTaskExecutions: conc,
  });
  const running = worker.run();
  return { close: async () => { worker.shutdown(); await running; await connection.close(); } };
}
