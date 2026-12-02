import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const Workflow = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  enabled: z.boolean(),
  createdAt: z.iso.datetime(),
}).meta({ id: 'Workflow' });

export class WorkflowDto extends createZodDto(Workflow) {}
export class CreateWorkflowDto extends createZodDto(Workflow.pick({ name: true, enabled: true }).meta({ id: 'CreateWorkflow' })) {}
export class MeDto extends createZodDto(z.object({ userId: z.string() }).meta({ id: 'Me' })) {}
export class ErrorDto extends createZodDto(z.object({
  statusCode: z.number().int(),
  message: z.string(),
  error: z.string().optional(),
  errors: z.array(z.unknown()).optional(),
}).meta({ id: 'Error' })) {}
