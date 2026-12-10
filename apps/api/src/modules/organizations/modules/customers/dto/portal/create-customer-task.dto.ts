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
  @IsString({ message: 'Título deve ser um texto' })
  @MinLength(1, { message: 'Título não pode ser vazio' })
  @MaxLength(200, { message: 'Título deve ter no máximo 200 caracteres' })
  title!: string;

  @ApiPropertyOptional({ description: 'Instruções para o cliente' })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Descrição deve ser um texto' })
  @MaxLength(2000, { message: 'Descrição deve ter no máximo 2000 caracteres' })
  description?: string;

  @ApiProperty({ description: 'Prazo (YYYY-MM-DD)', example: '2026-12-31' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Prazo deve estar no formato AAAA-MM-DD',
  })
  dueDate!: string;

  @ApiPropertyOptional({ enum: TASK_RECURRENCES, default: 'none' })
  @IsOptional()
  @IsIn(TASK_RECURRENCES, { message: 'Recorrência inválida' })
  recurrence?: string;

  @ApiPropertyOptional({ description: 'Documento do cliente a anexar' })
  @IsOptional()
  @IsUUID('all', { message: 'Documento inválido' })
  documentId?: string;
}

export class ListCustomerTasksQueryDto {
  @ApiPropertyOptional({ enum: ['open', 'done', 'cancelled'] })
  @IsOptional()
  @IsIn(['open', 'done', 'cancelled'], { message: 'Status inválido' })
  status?: string;
}
