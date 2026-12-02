import express from 'express';
import { z } from 'zod';
import { createDocument } from 'zod-openapi';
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
}).meta({ id: 'CreateWorkflow' });
const Workflow = CreateWorkflow.extend({ id: z.string() }).meta({ id: 'Workflow' });

// The spec is assembled by hand from the same Zod schemas: routes are declared twice.
const openapi = createDocument({
  openapi: '3.1.0',
  info: { title: 'AREA PoC', version: '1.0' },
  paths: {
    '/about.json': { get: { responses: { 200: { description: 'Catalogue' } } } },
    '/workflows': {
      post: {
        requestBody: { content: { 'application/json': { schema: CreateWorkflow } } },
        responses: { 201: { description: 'Created', content: { 'application/json': { schema: Workflow } } } },
      },
    },
  },
});

const app = express();
app.use(express.json());

app.get('/about.json', (_req, res) => { res.json(about); });
app.post('/workflows', (req, res) => {
  const parsed = CreateWorkflow.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json({ error: 'validation_error', issues: parsed.error.issues });
  res.status(201).json({ id: randomUUID(), ...parsed.data });
});
app.get('/openapi.json', (_req, res) => { res.json(openapi); });

app.listen(8080, '0.0.0.0');
