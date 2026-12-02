import { Elysia, t } from 'elysia';
import { openapi } from '@elysiajs/openapi';
import { randomUUID } from 'node:crypto';

const about = await Bun.file('about.json').json();

const WorkflowNode = t.Object({
  id: t.String({ minLength: 1 }),
  type: t.UnionEnum(['trigger', 'reaction', 'condition']),
  params: t.Record(t.String(), t.Unknown()),
});
const CreateWorkflow = t.Object({
  name: t.String({ minLength: 1, maxLength: 100 }),
  nodes: t.Array(WorkflowNode, { minItems: 1, maxItems: 20 }),
});
const Workflow = t.Composite([t.Object({ id: t.String() }), CreateWorkflow]);

new Elysia()
  .use(openapi({ path: '/docs', specPath: '/openapi.json' }))
  // Elysia answers 422 by default; the AREA contract wants 400
  .onError(({ code, error, set }) => {
    if (code === 'VALIDATION') {
      set.status = 400;
      return { error: 'validation_error', issues: error.all };
    }
  })
  .get('/about.json', () => about)
  .post('/workflows', ({ body, set }) => {
    set.status = 201;
    return { id: randomUUID(), ...body };
  }, { body: CreateWorkflow, response: { 201: Workflow } })
  .listen({ port: 8080, hostname: '0.0.0.0' });
