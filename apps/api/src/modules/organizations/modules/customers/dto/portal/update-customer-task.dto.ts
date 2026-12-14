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
  @IsString({ message: 'validation.customers.titleString' })
  @MinLength(1, { message: 'validation.customers.titleEmpty' })
  @MaxLength(200, { message: 'validation.customers.titleMax200' })
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'validation.customers.descriptionString' })
  @MaxLength(2000, { message: 'validation.customers.descriptionMax2000' })
  description?: string | null;

  @ApiPropertyOptional({ description: 'Prazo (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'validation.customers.dueDateFormat',
  })
  dueDate?: string;

  @ApiPropertyOptional({ enum: TASK_RECURRENCES })
  @IsOptional()
  @IsIn(TASK_RECURRENCES, { message: 'validation.customers.recurrenceInvalid' })
  recurrence?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Documento do cliente (null remove)',
  })
  @IsOptional()
  @IsUUID('all', { message: 'validation.customers.documentInvalid' })
  documentId?: string | null;
}
