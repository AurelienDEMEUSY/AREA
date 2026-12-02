import { BASE, inngest, SIGNING_KEY } from './inngest.js';

export const info = {
  name: 'inngest', label: 'Inngest (self-hosted)', versions: 'inngest (SDK) 4.27.0, inngest/inngest:v1.53.0 (`inngest start`) + valkey/valkey:9.2.1 + PostgreSQL 18.7',
  license: 'SDK Apache-2.0 ; serveur SSPL-1.0 + « Apache 2.0 Future License » (DOSP)', profile: 'inngest',
  services: ['poc-18-inngest', 'poc-18-valkey', 'poc-18-postgres'], restartContainer: 'poc-18-inngest', engineFiles: [],
};
const api = async (path, init = {}) => {
  const r = await fetch(BASE + path, { ...init, headers: { authorization: `Bearer ${SIGNING_KEY}`, 'content-type': 'application/json', ...init.headers } });
  if (!r.ok) throw new Error(`${path} -> HTTP ${r.status} ${await r.text()}`);
  return r.json();
};

const eventIds = new Map(); // our run id -> Inngest event id (runs are looked up by event); survives reconnects

export async function connect() {
  const send = async (kind, items) => {
    const { ids } = await inngest.send(items.map(({ run, input }) => ({ name: `area/${kind}`, id: run, data: { run, ...input } })));
    items.forEach(({ run }, i) => eventIds.set(run, ids[i]));
  };
  const runOf = async (run) => (await api(`/v1/events/${eventIds.get(run)}/runs`)).data.at(-1);
  return {
    ready: async () => (await fetch(`${BASE}/health`)).ok,
    start: (kind, run, input) => send(kind, [{ run, input }]),
    startMany: (kind, items) => send(kind, items),
    // HTTP call to the Inngest server, outside the app's PostgreSQL transaction: dual write
    startInTx: async (_c, kind, run, input) => { await send(kind, [{ run, input }]); return { transactional: false }; },
    signal: async (run, value) => { await inngest.send({ name: 'area/review.decision', data: { run, value } }); return true; },
    async status(run) {
      const r = await runOf(run);
      if (!r) return { status: 'unknown' };
      if (r.status === 'Completed') return { status: 'completed', output: r.output };
      if (['Failed', 'Cancelled'].includes(r.status)) return { status: 'failed', error: JSON.stringify(r.output), raw: r.status };
      return { status: 'running', raw: r.status };
    },
    async replay(run) {
      // no REST "replay" on the self-hosted server: same event re-sent with a new id (the stored event is the input)
      const { ids } = await inngest.send({ name: 'area/fixme', id: `${run}-replay`, data: { run } });
      eventIds.set(run, ids[0]);
      return 'nouvel envoi de l\'événement (id différent) : pas d\'API REST de rejeu en self-hosted utilisée';
    },
    close: async () => {},
  };
}
