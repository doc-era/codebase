import { ApiPropertyOptional } from '@nestjs/swagger';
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
import { TASK_RECURRENCES } from './create-customer-task.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateCustomerTaskDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Título deve ser um texto' })
  @MinLength(1, { message: 'Título não pode ser vazio' })
  @MaxLength(200, { message: 'Título deve ter no máximo 200 caracteres' })
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Descrição deve ser um texto' })
  @MaxLength(2000, { message: 'Descrição deve ter no máximo 2000 caracteres' })
  description?: string | null;

  @ApiPropertyOptional({ description: 'Prazo (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Prazo deve estar no formato AAAA-MM-DD',
  })
  dueDate?: string;

  @ApiPropertyOptional({ enum: TASK_RECURRENCES })
  @IsOptional()
  @IsIn(TASK_RECURRENCES, { message: 'Recorrência inválida' })
  recurrence?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Documento do cliente (null remove)',
  })
  @IsOptional()
  @IsUUID('all', { message: 'Documento inválido' })
  documentId?: string | null;
}
