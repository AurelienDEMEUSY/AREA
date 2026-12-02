import { execFileSync } from 'node:child_process';
import { hatchet } from './hatchet.js';
import { workflows } from './workflows.js';

export const info = {
  name: 'hatchet', label: 'Hatchet (hatchet-lite)', versions: '@hatchet-dev/typescript-sdk 1.49.2, ghcr.io/hatchet-dev/hatchet/hatchet-lite:v0.122.0, PostgreSQL 18.7 (file de messages PostgreSQL)',
  license: 'MIT', profile: 'hatchet', services: ['poc-18-hatchet', 'poc-18-postgres'], restartContainer: 'poc-18-hatchet', engineFiles: [],
};

// API token for the seeded default tenant (hatchet-lite has no non-interactive bootstrap other than hatchet-admin)
export async function setup() {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < 120000) {
    for (const bin of ['/hatchet-admin', '/hatchet/hatchet-admin', 'hatchet-admin']) {
      try {
        const out = execFileSync('docker', ['exec', 'poc-18-hatchet', bin, 'token', 'create', '--config', '/config', '--tenant-id', '707d0855-80ab-4e1f-a156-f1c4546cbf52'],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        const token = out.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0];
        if (token) {
          Object.assign(process.env, { HATCHET_CLIENT_TOKEN: token, HATCHET_CLIENT_TLS_STRATEGY: 'none', HATCHET_CLIENT_HOST_PORT: 'localhost:50061' });
          return;
        }
        last = out;
      } catch (e) { last = e.stderr?.toString() || e.message; }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`hatchet token: ${String(last).slice(-300)}`);
}

const ids = new Map(); // our run id -> Hatchet workflow run id; survives reconnects

export async function connect() {
  const hc = hatchet();
  const W = workflows();
  const start = async (kind, run, input) => { ids.set(run, await (await W[kind].runNoWait({ run, ...input })).getWorkflowRunId()); };
  return {
    ready: async () => { await hc.runs.list({ limit: 1 }); return true; },
    start,
    async startMany(kind, items) {
      const refs = await W[kind].runNoWait(items.map(({ run, input }) => ({ run, ...input })));
      await Promise.all(refs.map(async (ref, i) => ids.set(items[i].run, await ref.getWorkflowRunId())));
    },
    // gRPC call, outside the app's PostgreSQL transaction (even though Hatchet stores its state in PostgreSQL): dual write
    startInTx: async (_c, kind, run, input) => { await start(kind, run, input); return { transactional: false }; },
    signal: async (run, value) => { await hc.events.push('area:review', { run, value }); return true; },
    async status(run) {
      const s = await hc.runs.get_status(ids.get(run));
      if (s === 'COMPLETED') return { status: 'completed' };
      if (s === 'FAILED' || s === 'CANCELLED') {
        const d = await hc.runs.get(ids.get(run));
        return { status: 'failed', raw: s, error: JSON.stringify(d.tasks?.map((t) => t.errorMessage).filter(Boolean) ?? d.run?.errorMessage ?? '').slice(0, 200) };
      }
      return { status: 'running', raw: s };
    },
    async replay(run) {
      await hc.runs.replay({ ids: [ids.get(run)] });
      return 'hatchet.runs.replay({ ids })';
    },
    close: async () => {},
  };
}
