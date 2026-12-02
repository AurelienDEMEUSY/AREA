import { describe, expect, it } from 'vitest';
import { createApiClient, WorkflowSchema } from '../src/index.js';

describe('shared', () => {
  it('accepts a valid workflow', () => {
    expect(WorkflowSchema.parse({ id: 'wf_1', name: 'a', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }).id).toBe('wf_1');
  });
  it('rejects an empty name', () => {
    expect(WorkflowSchema.safeParse({ id: 'wf_1', name: '', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }).success).toBe(false);
  });
  it('parses API responses with the schema', async () => {
    const fake = (() => Promise.resolve(new Response(JSON.stringify({ userId: 'u1' }), { status: 200 }))) as typeof fetch;
    await expect(createApiClient('http://x', 't', fake).getMe()).resolves.toEqual({ userId: 'u1' });
  });
});
