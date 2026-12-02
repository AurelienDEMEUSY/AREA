import { Body, CanActivate, ConflictException, Controller, ExecutionContext, Get, Injectable, NotFoundException, Param, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { CreateWorkflowDto, ErrorDto, MeDto, Workflow as WorkflowSchema, WorkflowDto } from './schemas.js';

type Workflow = z.infer<typeof WorkflowSchema>;
const store = new Map<string, Workflow>([['wf_1', { id: 'wf_1', name: 'Daily digest', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }]]);

@Injectable()
class BearerGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>().headers.authorization !== 'Bearer secret-token') throw new UnauthorizedException();
    return true;
  }
}

@Controller()
export class AppController {
  @Get('workflows/:id')
  @ZodResponse({ status: 200, type: WorkflowDto })
  @ApiResponse({ status: 404, type: ErrorDto.Output })
  getWorkflow(@Param('id') id: string) {
    const w = store.get(id);
    if (!w) throw new NotFoundException(`Workflow ${id} not found`);
    return w;
  }

  @Post('workflows')
  @ZodResponse({ status: 201, type: WorkflowDto })
  @ApiResponse({ status: 400, type: ErrorDto.Output })
  createWorkflow(@Body() body: CreateWorkflowDto) {
    if ([...store.values()].some((x) => x.name === body.name)) throw new ConflictException('Workflow already exists');
    const w = { id: `wf_${store.size + 1}`, ...body, createdAt: new Date().toISOString() };
    store.set(w.id, w);
    return w;
  }

  @Get('me')
  @UseGuards(BearerGuard)
  @ApiBearerAuth()
  @ZodResponse({ status: 200, type: MeDto })
  @ApiResponse({ status: 401, type: ErrorDto.Output })
  getMe() {
    return { userId: 'user_1' };
  }
}
