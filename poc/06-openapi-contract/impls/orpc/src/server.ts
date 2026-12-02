import { createServer, type IncomingHttpHeaders } from 'node:http';
import { os, ORPCError } from '@orpc/server';
import { OpenAPIHandler } from '@orpc/openapi/node';
import { OpenAPIReferencePlugin } from '@orpc/openapi/plugins';
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4';
import { z } from 'zod';
import { DRIFT, drift } from './drift.ts';

const Workflow = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  enabled: z.boolean(),
  createdAt: z.iso.datetime(),
});
const CreateWorkflow = Workflow.pick({ name: true, enabled: true });
const Me = z.object({ userId: z.string() });

const store = new Map<string, z.infer<typeof Workflow>>([['wf_1', { id: 'wf_1', name: 'Daily digest', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }]]);
const base = os.$context<{ headers: IncomingHttpHeaders }>();

const router = {
  getWorkflow: base
    .route({ method: 'GET', path: '/workflows/{id}' })
    .errors({ NOT_FOUND: { message: 'Workflow not found' } })
    .input(z.object({ id: z.string() }))
    .output(Workflow)
    .handler(({ input, errors }) => {
      const w = store.get(input.id);
      if (!w) throw errors.NOT_FOUND();
      return drift(w);
    }),
  createWorkflow: base
    .route({ method: 'POST', path: '/workflows', successStatus: 201 })
    .errors({ BAD_REQUEST: { message: 'Input validation failed', data: z.object({ issues: z.array(z.unknown()) }) } })
    .input(CreateWorkflow)
    .output(Workflow)
    .handler(({ input }) => {
      if (DRIFT === 'status409') throw new ORPCError('CONFLICT', { message: 'Workflow already exists' });
      const w = { id: `wf_${store.size + 1}`, ...input, createdAt: new Date().toISOString() };
      store.set(w.id, w);
      return drift(w);
    }),
  getMe: base
    .route({ method: 'GET', path: '/me', spec: (op) => ({ ...op, security: [{ bearer: [] }] }) })
    .errors({ UNAUTHORIZED: { message: 'Unauthorized' } })
    .output(Me)
    .handler(({ context, errors }) => {
      if (context.headers.authorization !== 'Bearer secret-token') throw errors.UNAUTHORIZED();
      return { userId: 'user_1' };
    }),
};

const specOptions = {
  info: { title: 'AREA PoC', version: '1.0.0' },
  components: { securitySchemes: { bearer: { type: 'http' as const, scheme: 'bearer' } } },
  commonSchemas: { Workflow: { schema: Workflow }, CreateWorkflow: { schema: CreateWorkflow }, Me: { schema: Me } },
};
const handler = new OpenAPIHandler(router, {
  plugins: [new OpenAPIReferencePlugin({ schemaConverters: [new ZodToJsonSchemaConverter()], specPath: '/openapi.json', docsPath: '/docs', specGenerateOptions: specOptions })],
});

createServer(async (req, res) => {
  const { matched } = await handler.handle(req, res, { context: { headers: req.headers } });
  if (!matched) res.writeHead(404, { 'content-type': 'application/json' }).end('{"code":"NOT_FOUND","status":404,"message":"Not found"}');
}).listen(Number(process.env.PORT ?? 44016), '127.0.0.1');
