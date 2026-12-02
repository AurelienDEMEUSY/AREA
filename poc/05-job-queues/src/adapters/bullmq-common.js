import { Queue, Worker } from 'bullmq';

// Worker lock tuned from 30 s (default) to 10 s so crash recovery is comparable to the other candidates.
const WORKER_OPTS = { lockDuration: 10000, stalledInterval: 5000 };

export function makeBull(connection, backendFactory) {
  const queues = new Map();
  const workers = [];
  const queue = (q) => {
    if (!queues.has(q)) queues.set(q, new Queue(q, { connection }, backendFactory));
    return queues.get(q);
  };
  return {
    enqueue: async (q, d, o = {}) => (await queue(q).add('job', d, {
      ...(o.delayMs && { delay: o.delayMs }),
      ...(o.retryLimit != null && { attempts: o.retryLimit + 1, backoff: { type: 'exponential', delay: o.backoffMs ?? 1000 } }),
    })).id,
    async enqueueTx() { throw new Error('unsupported: no transaction handle in the BullMQ API (dual write)'); },
    enqueueBatch: (q, ds) => queue(q).addBulk(ds.map((data) => ({ name: 'job', data }))),
    jobExists: async (q, id) => (await queue(q).getJob(id)) != null,
    deadLetters: async (q) => (await queue(q).getFailed()).map((j) => j.id),
    replay: async (q, ids) => { for (const id of ids) await (await queue(q).getJob(id)).retry('failed'); },
    schedule: (q, everyS) => queue(q).upsertJobScheduler('tick', { pattern: `*/${everyS} * * * * *` }, { name: 'tick', data: { kind: 'tick' } }),
    async work(q, handler, { concurrency }) {
      const w = new Worker(q, async (job) => handler(job.data), { connection, concurrency, ...WORKER_OPTS }, backendFactory);
      w.on('error', (e) => console.error('[bullmq]', e.message));
      workers.push(w);
      await w.waitUntilReady();
    },
    async close() {
      await Promise.all(workers.map((w) => w.close()));
      await Promise.all([...queues.values()].map((x) => x.close()));
    },
  };
}
