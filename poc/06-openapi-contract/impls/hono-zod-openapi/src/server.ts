import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';
import { serve } from '@hono/node-server';
import { DRIFT, drift } from './drift.ts';

const Workflow = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  enabled: z.boolean(),
  createdAt: z.iso.datetime(),
}).openapi('Workflow');
const CreateWorkflow = Workflow.pick({ name: true, enabled: true }).openapi('CreateWorkflow');
const Me = z.object({ userId: z.string() }).openapi('Me');
const ErrorBody = z.object({ statusCode: z.number().int(), message: z.string() }).openapi('Error');
const json = <T extends z.ZodType>(schema: T, description: string) => ({ content: { 'application/json': { schema } }, description });

const store = new Map<string, z.infer<typeof Workflow>>([['wf_1', { id: 'wf_1', name: 'Daily digest', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }]]);

const app = new OpenAPIHono({
  defaultHook: (result, c) => {
    if (!result.success) return c.json({ statusCode: 400, message: z.prettifyError(result.error) }, 400);
  },
});
app.openAPIRegistry.registerComponent('securitySchemes', 'bearer', { type: 'http', scheme: 'bearer' });

app.openapi(createRoute({
  method: 'get', path: '/workflows/{id}', operationId: 'getWorkflow',
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: json(Workflow, 'The workflow'), 404: json(ErrorBody, 'Not found') },
}), (c) => {
  const w = store.get(c.req.valid('param').id);
  if (!w) return c.json({ statusCode: 404, message: 'Workflow not found' }, 404);
  return c.json(drift(w), 200);
});

app.openapi(createRoute({
  method: 'post', path: '/workflows', operationId: 'createWorkflow',
  request: { body: { content: { 'application/json': { schema: CreateWorkflow } }, required: true } },
  responses: { 201: json(Workflow, 'Created'), 400: json(ErrorBody, 'Invalid body') },
}), (c) => {
  if (DRIFT === 'status409') return c.json({ statusCode: 409, message: 'Workflow already exists' }, 409 as any);
  const w = { id: `wf_${store.size + 1}`, ...c.req.valid('json'), createdAt: new Date().toISOString() };
  store.set(w.id, w);
  return c.json(drift(w), 201);
});

app.openapi(createRoute({
  method: 'get', path: '/me', operationId: 'getMe', security: [{ bearer: [] }],
  responses: { 200: json(Me, 'Current user'), 401: json(ErrorBody, 'Missing or invalid token') },
}), (c) => {
  if (c.req.header('authorization') !== 'Bearer secret-token') return c.json({ statusCode: 401, message: 'Unauthorized' }, 401);
  return c.json({ userId: 'user_1' }, 200);
});

app.doc('/openapi.json', { openapi: '3.0.3', info: { title: 'AREA PoC', version: '1.0.0' } });
app.get('/docs', swaggerUI({ url: '/openapi.json' }));
serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 44014), hostname: '127.0.0.1' });
