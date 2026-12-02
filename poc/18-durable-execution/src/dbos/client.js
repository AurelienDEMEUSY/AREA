import { DBOS, DBOSClient } from '@dbos-inc/dbos-sdk';
import { PG_URL } from '../common.js';

export const info = {
  name: 'dbos', label: 'DBOS Transact', versions: '@dbos-inc/dbos-sdk 5.7.0, PostgreSQL 18.7',
  license: 'MIT', profile: null, services: ['poc-18-postgres'], restartContainer: 'poc-18-postgres',
  recoverByIdentity: true, engineFiles: [],
};
const opts = (kind, run) => ({ queueName: 'area', workflowName: kind, workflowID: run });

export async function connect() {
  await DBOS.migrate(PG_URL); // system tables (normally created by the first DBOS.launch)
  const client = await DBOSClient.create({ systemDatabaseUrl: PG_URL, applicationName: 'poc18' });
  return {
    ready: async () => { await client.listWorkflows({ limit: 1 }); return true; },
    start: (kind, run, input) => client.enqueue(opts(kind, run), { run, ...input }),
    // native: the workflow row is written with the caller's pg client, inside its transaction
    startInTx: async (c, kind, run, input) => { await client.enqueueInTransaction(c, opts(kind, run), { run, ...input }); return { transactional: true }; },
    signal: async (run, value) => { await client.send(run, value, 'review'); return true; },
    async status(run) {
      const s = await client.getWorkflow(run);
      if (!s) return { status: 'unknown' };
      if (s.status === 'SUCCESS') return { status: 'completed', output: s.output };
      if (['ERROR', 'MAX_RECOVERY_ATTEMPTS_EXCEEDED', 'CANCELLED'].includes(s.status)) return { status: 'failed', error: String(s.error?.message ?? s.error), raw: s.status };
      return { status: 'running', raw: s.status };
    },
    async replay(run) {
      const id = await client.forkWorkflow(run, 0, { queueName: 'area' });
      return `client.forkWorkflow(id, 0) -> nouveau workflow ${id}`;
    },
    close: () => client.destroy(),
  };
}
