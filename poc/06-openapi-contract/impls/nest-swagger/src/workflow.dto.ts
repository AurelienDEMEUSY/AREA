import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsBoolean, IsString, Length } from 'class-validator';

export class WorkflowDto {
  id: string;
  @IsString() @Length(1, 100)
  name: string;
  @IsBoolean()
  enabled: boolean;
  /** @example 2026-01-01T00:00:00.000Z */
  createdAt: string;
}

export class CreateWorkflowDto extends PickType(WorkflowDto, ['name', 'enabled'] as const) {}

export class MeDto {
  userId: string;
}

export class ErrorDto {
  statusCode: number;
  @ApiProperty({ oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] })
  message: string | string[];
  error?: string;
}
