import pg from 'pg';
import { QUEUE, boom, type OrmCase } from '../common.ts';

export async function create(url: string): Promise<OrmCase> {
  const pool = new pg.Pool({ connectionString: url, max: 50 });
  return {
    dedup: {
      on_conflict_do_nothing_returning: async (k) =>
        (await pool.query('INSERT INTO hook_events(dedup_key) VALUES ($1) ON CONFLICT (dedup_key) DO NOTHING RETURNING id', [k])).rowCount === 1,
    },
    async enqueue(boss, key, fail) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('INSERT INTO hook_events(dedup_key) VALUES ($1)', [key]);
        const id = await boss.send(QUEUE, { key }, { db: { executeSql: (text, values) => c.query(text, values) } });
        if (fail) boom();
        await c.query('COMMIT');
        return id;
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    },
    async insertBatch(rows) {
      const params: unknown[] = [];
      const vals = rows.map((r, i) => { params.push(r.workflowId, r.kind, JSON.stringify(r.config)); return `($${i * 3 + 1}, $${i * 3 + 2}, $${i * 3 + 3})`; });
      await pool.query(`INSERT INTO nodes(workflow_id, kind, config) VALUES ${vals.join(', ')}`, params);
    },
    selectById: async (id) => (await pool.query('SELECT id, workflow_id, kind, config FROM nodes WHERE id = $1', [id])).rows[0],
    jsonFilter: async (repo) => (await pool.query('SELECT id, workflow_id, kind, config FROM nodes WHERE config @> $1::jsonb', [JSON.stringify({ trigger: { repo } })])).rows.length,
    jsonApi: 'SQL brut : config @> $1::jsonb',
    close: () => pool.end(),
  };
}
