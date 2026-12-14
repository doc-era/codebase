import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const TASK_RECURRENCES = ['none', 'monthly', 'quarterly', 'yearly'];

export class CreateCustomerTaskDto {
  @ApiProperty({ example: 'Enviar extrato bancário' })
  @Transform(trim)
  @IsString({ message: 'validation.customers.titleString' })
  @MinLength(1, { message: 'validation.customers.titleEmpty' })
  @MaxLength(200, { message: 'validation.customers.titleMax200' })
  title!: string;

  @ApiPropertyOptional({ description: 'Instruções para o cliente' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'validation.customers.descriptionString' })
  @MaxLength(2000, { message: 'validation.customers.descriptionMax2000' })
  description?: string;

  @ApiProperty({ description: 'Prazo (YYYY-MM-DD)', example: '2026-12-31' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'validation.customers.dueDateFormat',
  })
  dueDate!: string;

  @ApiPropertyOptional({ enum: TASK_RECURRENCES, default: 'none' })
  @IsOptional()
  @IsIn(TASK_RECURRENCES, { message: 'validation.customers.recurrenceInvalid' })
  recurrence?: string;

  @ApiPropertyOptional({ description: 'Documento do cliente a anexar' })
  @IsOptional()
  @IsUUID('all', { message: 'validation.customers.documentInvalid' })
  documentId?: string;
}

export class ListCustomerTasksQueryDto {
  @ApiPropertyOptional({ enum: ['open', 'done', 'cancelled'] })
  @IsOptional()
  @IsIn(['open', 'done', 'cancelled'], {
    message: 'validation.customers.statusInvalid',
  })
  status?: string;
}
