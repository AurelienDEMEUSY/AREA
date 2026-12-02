// Same Hono app on every runtime; each uses its native HTTP server.
import { Hono } from 'hono';
import { readFileSync } from 'node:fs';

const about = JSON.parse(readFileSync('about.json', 'utf8'));
const app = new Hono();
app.get('/about.json', (c) => c.json(about));

if (globalThis.Bun) {
  Bun.serve({ fetch: app.fetch, port: 8080, hostname: '0.0.0.0' });
} else if (globalThis.Deno) {
  Deno.serve({ port: 8080, hostname: '0.0.0.0', onListen() {} }, app.fetch);
} else {
  const { serve } = await import('@hono/node-server');
  serve({ fetch: app.fetch, port: 8080, hostname: '0.0.0.0' });
}
