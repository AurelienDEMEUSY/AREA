import { Body, CanActivate, Controller, ExecutionContext, Get, HttpCode, Injectable, NotFoundException, Param, Post, ConflictException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiNotFoundResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { CreateWorkflowDto, ErrorDto, MeDto, WorkflowDto } from './workflow.dto.js';
import { DRIFT, drift } from './drift.js';

const store = new Map<string, WorkflowDto>([['wf_1', { id: 'wf_1', name: 'Daily digest', enabled: true, createdAt: '2026-01-01T00:00:00.000Z' }]]);

@Injectable()
class BearerGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.switchToHttp().getRequest().headers.authorization !== 'Bearer secret-token') throw new UnauthorizedException();
    return true;
  }
}

@Controller()
export class AppController {
  @Get('workflows/:id')
  @ApiNotFoundResponse({ type: ErrorDto })
  getWorkflow(@Param('id') id: string): WorkflowDto {
    const w = store.get(id);
    if (!w) throw new NotFoundException(`Workflow ${id} not found`);
    return drift(w);
  }

  @Post('workflows')
  @HttpCode(201)
  @ApiBadRequestResponse({ type: ErrorDto })
  createWorkflow(@Body() body: CreateWorkflowDto): WorkflowDto {
    if (DRIFT === 'status409') throw new ConflictException('Workflow already exists');
    const w = { id: `wf_${store.size + 1}`, name: body.name, enabled: body.enabled, createdAt: new Date().toISOString() };
    store.set(w.id, w);
    return drift(w);
  }

  @Get('me')
  @UseGuards(BearerGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ type: ErrorDto })
  getMe(): MeDto {
    return { userId: 'user_1' };
  }
}
