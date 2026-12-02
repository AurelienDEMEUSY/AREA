import { serve } from '@hono/node-server';
import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const about = JSON.parse(readFileSync('about.json', 'utf8'));

const WorkflowNode = z.object({
  id: z.string().min(1),
  type: z.enum(['trigger', 'reaction', 'condition']),
  params: z.record(z.string(), z.unknown()),
});
const CreateWorkflow = z.object({
  name: z.string().min(1).max(100),
  nodes: z.array(WorkflowNode).min(1).max(20),
}).openapi('CreateWorkflow');
const Workflow = CreateWorkflow.extend({ id: z.string() }).openapi('Workflow');

const app = new OpenAPIHono({
  defaultHook: (result, c) => {
    if (!result.success) return c.json({ error: 'validation_error', issues: result.error.issues }, 400);
  },
});

app.get('/about.json', (c) => c.json(about));

const createWorkflow = createRoute({
  method: 'post',
  path: '/workflows',
  request: { body: { content: { 'application/json': { schema: CreateWorkflow } }, required: true } },
  responses: { 201: { description: 'Created', content: { 'application/json': { schema: Workflow } } } },
});
app.openapi(createWorkflow, (c) => c.json({ id: randomUUID(), ...c.req.valid('json') }, 201));

app.doc('/openapi.json', { openapi: '3.0.0', info: { title: 'AREA PoC', version: '1.0' } });

serve({ fetch: app.fetch, port: 8080, hostname: '0.0.0.0' });
