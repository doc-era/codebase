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
    message: 'validation.dashboard.typeEnum',
  })
  type?: 'upcoming' | 'overdue' | 'all' = 'all';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.dashboard.limitInt' })
  @Min(1, { message: 'validation.dashboard.limitMin' })
  @Max(100, { message: 'validation.dashboard.limitMax' })
  limit?: number = 10;

  @IsOptional()
  @IsDateString({}, { message: 'validation.dashboard.startDateFormat' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'validation.dashboard.endDateFormat' })
  endDate?: string;
}
