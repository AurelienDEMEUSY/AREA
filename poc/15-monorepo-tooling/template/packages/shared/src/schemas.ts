import { z } from 'zod';

export const WorkflowSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  enabled: z.boolean(),
  createdAt: z.iso.datetime(),
});
export const CreateWorkflowSchema = WorkflowSchema.pick({ name: true, enabled: true });
export const MeSchema = z.object({ userId: z.string() });
export const ErrorSchema = z.object({
  statusCode: z.number().int(),
  message: z.string(),
  error: z.string().optional(),
});
export type Workflow = z.infer<typeof WorkflowSchema>;
export type CreateWorkflow = z.infer<typeof CreateWorkflowSchema>;
