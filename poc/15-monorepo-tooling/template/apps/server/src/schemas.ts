import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { CreateWorkflowSchema, ErrorSchema, MeSchema, WorkflowSchema } from '@area/shared';

export const Workflow = WorkflowSchema.meta({ id: 'Workflow' });
export class WorkflowDto extends createZodDto(Workflow) {}
export class CreateWorkflowDto extends createZodDto(CreateWorkflowSchema.meta({ id: 'CreateWorkflow' })) {}
export class MeDto extends createZodDto(MeSchema.meta({ id: 'Me' })) {}
export class ErrorDto extends createZodDto(ErrorSchema.extend({ errors: z.array(z.unknown()).optional() }).meta({ id: 'Error' })) {}
