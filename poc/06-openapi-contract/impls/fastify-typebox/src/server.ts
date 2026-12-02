import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { Type, type Static } from 'typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { DRIFT, drift } from './drift.ts';

const Workflow = Type.Object({
  id: Type.String(),
  name: Type.String({ minLength: 1, maxLength: 100 }),
  enabled: Type.Boolean(),
  createdAt: Type.String({ format: 'date-time' }),
}, { $id: 'Workflow' });
const CreateWorkflow = Type.Pick(Workflow, ['name', 'enabled'], { $id: 'CreateWorkflow', additionalProperties: false });
const Me = Type.Object({ userId: Type.String() }, { $id: 'Me' });
const ErrorBody = Type.Object({
  statusCode: Type.Integer(),
  error: Type.Optional(Type.String()),
  code: Type.Optional(Type.String()),
  message: Type.String(),
}, { $id: 'Error' });


const store = new Map<string, Static<typeof Workflow>>([['wf_1', { id: 'wf_1', name: 'Daily digest', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }]]);

const app = Fastify().withTypeProvider<TypeBoxTypeProvider>();
for (const s of [Workflow, CreateWorkflow, Me, ErrorBody]) app.addSchema(s);
await app.register(swagger, {
  openapi: {
    info: { title: 'AREA PoC', version: '1.0.0' },
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
  },
  refResolver: { buildLocalReference: (json, _b, _f, i) => (json.$id as string) ?? `def-${i}` },
});
await app.register(swaggerUi, { routePrefix: '/docs' });
app.get('/openapi.json', { schema: { hide: true } }, () => app.swagger());

app.get('/workflows/:id', {
  schema: {
    operationId: 'getWorkflow',
    params: Type.Object({ id: Type.String() }),
    response: { 200: Workflow, 404: ErrorBody },
  },
}, async (req, reply) => {
  const w = store.get(req.params.id);
  if (!w) return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: `Workflow ${req.params.id} not found` });
  return drift(w);
});

app.post('/workflows', {
  schema: {
    operationId: 'createWorkflow',
    body: CreateWorkflow,
    response: { 201: Workflow, 400: ErrorBody },
  },
}, async (req, reply) => {
  if (DRIFT === 'status409') return (reply as any).code(409).send({ statusCode: 409, message: 'Workflow already exists' });
  const w = { id: `wf_${store.size + 1}`, ...req.body, createdAt: new Date().toISOString() };
  store.set(w.id, w);
  return reply.code(201).send(drift(w));
});

app.get('/me', {
  schema: {
    operationId: 'getMe',
    security: [{ bearer: [] }],
    response: { 200: Me, 401: ErrorBody },
  },
}, async (req, reply) => {
  if (req.headers.authorization !== 'Bearer secret-token') return reply.code(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Unauthorized' });
  return { userId: 'user_1' };
});

await app.ready();
await app.listen({ port: Number(process.env.PORT ?? 44013), host: '127.0.0.1' });
