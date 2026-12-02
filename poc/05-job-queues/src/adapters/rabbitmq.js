// RabbitMQ baseline: durable queues, publisher confirms, retries via TTL "delay" queue + DLX, dead letters via DLX.
import amqp from 'amqplib';
import { AMQP_URL } from '../common.js';

export const info = { name: 'rabbitmq', label: 'RabbitMQ (amqplib, DLX)', version: 'amqplib@2.4.3, RabbitMQ 4.4.1', license: 'MIT (amqplib) / MPL-2.0 (RabbitMQ)', extraContainers: 1, infra: ['poc-05-rabbitmq'] };

export async function create() {
  const conn = await amqp.connect(AMQP_URL);
  const ch = await conn.createConfirmChannel();
  const declared = new Set();
  async function declare(q) {
    if (declared.has(q)) return;
    await ch.assertQueue(`${q}.dlq`, { durable: true });
    await ch.assertQueue(q, { durable: true, arguments: { 'x-dead-letter-exchange': '', 'x-dead-letter-routing-key': `${q}.dlq` } });
    // messages wait here until their per-message TTL expires, then are dead-lettered back to q
    await ch.assertQueue(`${q}.delay`, { durable: true, arguments: { 'x-dead-letter-exchange': '', 'x-dead-letter-routing-key': q } });
    declared.add(q);
  }
  let seq = 0;
  async function publish(q, d, o = {}, attempt = 0) {
    await declare(q);
    const id = `${process.pid}-${++seq}`;
    const headers = { 'x-attempt': attempt, 'x-retry-limit': o.retryLimit ?? 0, 'x-backoff': o.backoffMs ?? 1000 };
    const target = o.delayMs ? `${q}.delay` : q;
    ch.sendToQueue(target, Buffer.from(JSON.stringify(d)), { persistent: true, messageId: id, headers, ...(o.delayMs && { expiration: String(o.delayMs) }) });
    return id;
  }
  return {
    async enqueue(q, d, o) { const id = await publish(q, d, o); await ch.waitForConfirms(); return id; },
    async enqueueTx() { throw new Error('unsupported: broker outside the database transaction (dual write)'); },
    async enqueueBatch(q, ds) { for (const d of ds) await publish(q, d); await ch.waitForConfirms(); },
    jobExists: async (q) => (await ch.checkQueue(q)).messageCount > 0, // qa only holds the test message
    deadLetters: async (q) => { await declare(q); const n = (await ch.checkQueue(`${q}.dlq`)).messageCount; return Array.from({ length: n }, (_, i) => `dlq#${i}`); },
    async replay(q) { // shovel the DLQ back into the main queue with a fresh attempt counter
      let m;
      while ((m = await ch.get(`${q}.dlq`, { noAck: false }))) {
        ch.sendToQueue(q, m.content, { persistent: true, messageId: m.properties.messageId, headers: { ...m.properties.headers, 'x-attempt': 0 } });
        await ch.waitForConfirms();
        ch.ack(m);
      }
    },
    schedule: null, // no scheduler in RabbitMQ: every replica would need its own timer (see naive baseline)
    async work(q, handler, { concurrency }) {
      await declare(q);
      const wch = await conn.createConfirmChannel();
      await wch.prefetch(concurrency);
      await wch.consume(q, async (m) => {
        try {
          await handler(JSON.parse(m.content.toString()));
          wch.ack(m);
        } catch {
          const h = m.properties.headers;
          if (h['x-attempt'] < h['x-retry-limit']) {
            const delay = h['x-backoff'] * 2 ** h['x-attempt'];
            wch.sendToQueue(`${q}.delay`, m.content, { persistent: true, messageId: m.properties.messageId, expiration: String(delay), headers: { ...h, 'x-attempt': h['x-attempt'] + 1 } });
            await wch.waitForConfirms();
            wch.ack(m);
          } else wch.nack(m, false, false); // -> DLX -> q.dlq
        }
      });
    },
    async close() { await conn.close().catch(() => {}); },
  };
}
