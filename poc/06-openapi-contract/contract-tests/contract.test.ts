// Contract test: same scenarios against any implementation.
// CONTRACT_MODE=ajv   -> validates each response against the served OpenAPI document (ajv).
// CONTRACT_MODE=prism -> traffic goes through a Prism proxy; a test fails when Prism reports a response violation (sl-violations header).
import { beforeAll, expect, test } from 'vitest';
import { Validator } from '@seriousme/openapi-schema-validator';
import { Ajv } from 'ajv';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const API = process.env.API_URL!; // implementation (spec source)
const BASE = process.env.TARGET_URL ?? API; // where traffic is sent (API or Prism); BASE_URL is reserved by Vite
const MODE = process.env.CONTRACT_MODE ?? 'ajv'; // not MODE: Vite sets MODE=test
let paths: any;
let ajv: Ajv;

beforeAll(async () => {
  const v = new Validator();
  const res = await v.validate(await (await fetch(`${API}/openapi.json`)).json());
  expect(res.valid, `invalid OpenAPI document: ${JSON.stringify(res.errors)}`).toBe(true);
  paths = (v.resolveRefs() as any).paths;
  ajv = v.version === '3.0' ? new Ajv({ strict: false, allErrors: true }) : new Ajv2020({ strict: false, allErrors: true });
  (addFormats as any).default(ajv);
});

async function call(method: string, template: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, { method, ...init });
  const text = await res.text();
  if (MODE === 'prism') {
    // Request violations are expected in negative tests (missing token, invalid body): only response violations count.
    const v = JSON.parse(res.headers.get('sl-violations') ?? '[]').filter((x: any) => x.location[0] === 'response');
    expect(v, `Prism violation on ${method} ${template} -> ${res.status}`).toEqual([]);
    return;
  }
  const responses = paths[template][method.toLowerCase()].responses;
  const doc = responses[res.status] ?? responses[`${String(res.status)[0]}XX`] ?? responses.default;
  expect(doc, `undocumented status ${res.status} for ${method} ${template}: ${text}`).toBeDefined();
  const schema = doc.content?.['application/json']?.schema;
  if (!schema) return;
  const ok = ajv.validate(schema, JSON.parse(text));
  expect(ok, `body of ${res.status} does not match schema: ${ajv.errorsText()} -- ${text}`).toBe(true);
}

const json = (body: unknown): RequestInit => ({ headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('GET /workflows/{id} existing', () => call('GET', '/workflows/{id}', '/workflows/wf_1'));
test('GET /workflows/{id} missing', () => call('GET', '/workflows/{id}', '/workflows/does-not-exist'));
test('POST /workflows valid', () => call('POST', '/workflows', '/workflows', json({ name: 'Morning mail', enabled: true })));
test('POST /workflows invalid', () => call('POST', '/workflows', '/workflows', json({ name: '' })));
test('GET /me without token', () => call('GET', '/me', '/me'));
test('GET /me with token', () => call('GET', '/me', '/me', { headers: { authorization: 'Bearer secret-token' } }));
