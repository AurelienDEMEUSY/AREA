import type { z } from 'zod';
import { CreateWorkflowSchema, ErrorSchema, MeSchema, WorkflowSchema, type CreateWorkflow } from './schemas.js';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function createApiClient(baseUrl: string, token?: string, fetchImpl: typeof fetch = fetch) {
  async function call<T extends z.ZodType>(schema: T, path: string, init?: RequestInit): Promise<z.infer<T>> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetchImpl(baseUrl + path, { ...init, headers });
    const body: unknown = await res.json();
    if (!res.ok) throw new ApiError(res.status, ErrorSchema.parse(body).message);
    return schema.parse(body);
  }
  return {
    getWorkflow: (id: string) => call(WorkflowSchema, `/workflows/${encodeURIComponent(id)}`),
    createWorkflow: (input: CreateWorkflow) =>
      call(WorkflowSchema, '/workflows', { method: 'POST', body: JSON.stringify(CreateWorkflowSchema.parse(input)) }),
    getMe: () => call(MeSchema, '/me'),
  };
}
