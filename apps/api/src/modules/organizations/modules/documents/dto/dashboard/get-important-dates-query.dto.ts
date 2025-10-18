import {
  IsEnum,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GetImportantDatesQueryDto {
  @IsOptional()
  @IsEnum(['upcoming', 'overdue', 'all'], {
    message: 'Type deve ser "upcoming", "overdue" ou "all"',
  })
  type?: 'upcoming' | 'overdue' | 'all' = 'all';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit deve ser um número inteiro' })
  @Min(1, { message: 'Limit deve ser no mínimo 1' })
  @Max(100, { message: 'Limit deve ser no máximo 100' })
  limit?: number = 10;

  @IsOptional()
  @IsDateString({}, { message: 'startDate deve estar no formato YYYY-MM-DD' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'endDate deve estar no formato YYYY-MM-DD' })
  endDate?: string;
}
