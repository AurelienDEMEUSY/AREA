// pg-boss réel dans la même base : `seed` crée le schéma pgboss, 5 000 jobs et une planification ;
// `check` prouve que le produit refonctionne après restauration (fetch + complete d'un job restauré).
import { PgBoss } from 'pg-boss';

const url = process.env.PG_URL ?? 'postgres://postgres:poc@127.0.0.1:48000/area';
const boss = new PgBoss({ connectionString: url, schema: 'pgboss', supervise: false, schedule: false });
boss.on('error', (e) => console.error('[pg-boss]', e.message));
await boss.start();

if (process.argv[2] === 'seed') {
  for (const q of ['area-hooks', 'area-poll']) if (!(await boss.getQueue(q))) await boss.createQueue(q);
  for (let i = 0; i < 5; i++) {
    await boss.insert('area-hooks', Array.from({ length: 1000 }, (_, j) => ({
      data: { workflowId: 1 + ((i * 1000 + j) % 5000), trigger: 'github.issue_opened', payload: { number: i * 1000 + j, title: `Bug ${i * 1000 + j}` } },
    })));
  }
  await boss.schedule('area-poll', '*/5 * * * *', { kind: 'poll' });
  console.log(JSON.stringify({ seeded: 5000 }));
} else {
  const [job] = await boss.fetch('area-hooks');
  if (!job) throw new Error('aucun job à traiter après restauration');
  await boss.complete('area-hooks', job.id);
  console.log(JSON.stringify({ fetched: job.id, workflowId: job.data.workflowId }));
}
await boss.stop({ graceful: false });
