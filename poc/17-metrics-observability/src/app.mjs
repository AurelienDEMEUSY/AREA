// Mini serveur AREA : exécute des runs (persistés dans executions), sert /metrics selon MODE, et les vues
// « web » /stats et « historique » /runs/:id, qui lisent la même table.
import http from 'node:http';
import pg from 'pg';

const { PORT, MODE, PG_URL } = process.env;
const pool = new pg.Pool({ connectionString: PG_URL, max: 5 });
const metrics = (await import(`./metrics/${MODE}.mjs`)).create(pool);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(areaId, fail) {
  const t0 = performance.now();
  const { rows: [ex] } = await pool.query(
    `INSERT INTO executions (area_id, user_id, status) SELECT id, user_id, 'running' FROM areas WHERE id = $1 RETURNING id`, [areaId]);
  await sleep(5 + Math.random() * 45); // le trigger puis la réaction
  const status = fail ? 'failed' : 'succeeded';
  const nodes = [{ node: 'trigger', input: { areaId }, output: { title: 'Issue' } },
    { node: 'reaction', input: { text: 'Issue' }, output: fail ? null : { ok: true } }];
  await pool.query(`UPDATE executions SET status = $2, finished_at = clock_timestamp(), nodes = $3, error = $4 WHERE id = $1`,
    [ex.id, status, JSON.stringify(nodes), fail ? 'reaction: HTTP 500' : null]);
  metrics.onRunFinished?.({ areaId, status, seconds: (performance.now() - t0) / 1000 });
  return { id: ex.id, status };
}

const STATS = `SELECT count(*)::int AS runs, count(*) FILTER (WHERE status = 'failed')::int AS failed,
  (SELECT area_id FROM executions WHERE status = 'failed' AND finished_at >= $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1)::int AS most_failing_area
  FROM executions WHERE status <> 'running' AND finished_at >= $1`;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/metrics') {
      if (metrics.handle) return metrics.handle(req, res);
      const body = await metrics.metrics();
      res.writeHead(200, { 'content-type': metrics.contentType }).end(body);
    } else if (url.pathname === '/run' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify(await run(Number(url.searchParams.get('area')), url.searchParams.get('fail') === '1')));
    } else if (url.pathname === '/stats') { // vue web : combien de runs sur une période, quelle AREA échoue le plus
      const { rows: [s] } = await pool.query(STATS, [url.searchParams.get('from') ?? '-infinity']);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(s));
    } else if (url.pathname.startsWith('/runs/')) { // historique : un run avec ses nœuds
      const { rows } = await pool.query('SELECT * FROM executions WHERE id = $1', [url.pathname.slice(6)]);
      res.writeHead(rows.length ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(rows[0] ?? null));
    } else res.writeHead(404).end();
  } catch (e) {
    res.writeHead(500).end(e.message);
  }
}).listen(Number(PORT), '127.0.0.1', () => console.log(`${MODE} :${PORT}`));
