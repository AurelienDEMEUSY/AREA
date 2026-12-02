import { Body, Controller, Get, Post } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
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
});
class CreateWorkflowDto extends createZodDto(CreateWorkflow) {}

@Controller()
export class AppController {
  @Get('about.json')
  about() {
    return about;
  }

  @Post('workflows')
  create(@Body() body: CreateWorkflowDto) {
    return { id: randomUUID(), ...body };
  }
}
