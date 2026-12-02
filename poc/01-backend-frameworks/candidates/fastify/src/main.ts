import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import { Type, type TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const about = JSON.parse(readFileSync('about.json', 'utf8'));

const WorkflowNode = Type.Object({
  id: Type.String({ minLength: 1 }),
  type: Type.Enum(['trigger', 'reaction', 'condition']),
  params: Type.Record(Type.String(), Type.Unknown()),
});
const CreateWorkflow = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 100 }),
  nodes: Type.Array(WorkflowNode, { minItems: 1, maxItems: 20 }),
});
const Workflow = Type.Intersect([Type.Object({ id: Type.String() }), CreateWorkflow]);

// allErrors: list every invalid field, not only the first one
const app = Fastify({ ajv: { customOptions: { allErrors: true } } }).withTypeProvider<TypeBoxTypeProvider>();
await app.register(swagger, { openapi: { info: { title: 'AREA PoC', version: '1.0' } } });

app.setErrorHandler((err, _req, reply) => {
  if (err.validation) return reply.code(400).send({ error: 'validation_error', issues: err.validation });
  reply.send(err);
});

app.get('/about.json', () => about);
app.post('/workflows', { schema: { body: CreateWorkflow, response: { 201: Workflow } } }, (req, reply) =>
  reply.code(201).send({ id: randomUUID(), ...req.body }),
);
app.get('/openapi.json', { schema: { hide: true } }, () => app.swagger());

await app.listen({ port: 8080, host: '0.0.0.0' });
