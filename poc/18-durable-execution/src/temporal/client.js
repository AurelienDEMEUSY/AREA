import { Client, Connection } from '@temporalio/client';
import { bundleWorkflowCode } from '@temporalio/worker';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADDRESS, BUNDLE } from './worker.js';

export const info = {
  name: 'temporal', label: 'Temporal (serveur + PostgreSQL)', versions: '@temporalio/* 1.27.0, temporalio/server:1.32.2 (frontend, history, matching, worker dans un processus) sur PostgreSQL 18.7 (plugin postgres12), schéma par temporalio/admin-tools:1.32.2',
  license: 'MIT (SDK et serveur)', profile: 'temporal', services: ['poc-18-temporal', 'poc-18-postgres'], restartContainer: 'poc-18-temporal',
  engineFiles: [],
};

export async function setup() {
  const { code } = await bundleWorkflowCode({ workflowsPath: fileURLToPath(new URL('./workflows.js', import.meta.url)), logger: { info() {}, warn() {}, error: console.error, debug() {}, trace() {}, log() {} } });
  writeFileSync(BUNDLE, code);
}

export async function connect() {
  const connection = await Connection.connect({ address: ADDRESS });
  const client = new Client({ connection });
  const start = (kind, run, input) => client.workflow.start(kind, { taskQueue: 'area', workflowId: run, args: [{ run, ...input }] });
  return {
    async ready() {
      // the server image (unlike start-dev) creates no namespace: register 'default' on first boot
      try { await client.workflowService.describeNamespace({ namespace: 'default' }); } catch (e) {
        if (e.code !== 5) throw e; // 5 = NOT_FOUND
        await client.workflowService.registerNamespace({ namespace: 'default', workflowExecutionRetentionPeriod: { seconds: 86400 } });
        throw new Error('namespace default just registered');
      }
      await client.workflowService.countWorkflowExecutions({ namespace: 'default' }); // goes through the namespace cache
      return true;
    },
    start,
    // gRPC call, outside the app's PostgreSQL transaction: dual write
    startInTx: async (_c, kind, run, input) => { await start(kind, run, input); return { transactional: false }; },
    signal: async (run, value) => { await client.workflow.getHandle(run).signal('review', value); return true; },
    async status(run) {
      const h = client.workflow.getHandle(run);
      const d = await h.describe();
      const name = d.status.name;
      if (name === 'COMPLETED') return { status: 'completed', output: await h.result() };
      if (['FAILED', 'TERMINATED', 'TIMED_OUT', 'CANCELLED'].includes(name)) {
        const error = await h.result().then(() => null, (e) => `${e.message} <- ${e.cause?.message} <- ${e.cause?.cause?.message}`);
        return { status: 'failed', error, raw: name };
      }
      return { status: 'running', raw: name };
    },
    async replay(run) {
      // native "reset": new run of the same workflow id, replayed from its first workflow task
      const { events } = await client.workflow.getHandle(run).fetchHistory();
      const ev = events.find((e) => e.workflowTaskCompletedEventAttributes);
      await client.workflowService.resetWorkflowExecution({ namespace: 'default', workflowExecution: { workflowId: run },
        workflowTaskFinishEventId: ev.eventId, reason: 'replay after fix', requestId: randomUUID() });
      return `workflowService.resetWorkflowExecution (reset au 1er WorkflowTaskCompleted, event ${ev.eventId})`;
    },
    close: () => connection.close(),
  };
}
