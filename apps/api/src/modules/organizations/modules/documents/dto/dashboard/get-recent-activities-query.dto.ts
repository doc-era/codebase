import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GetRecentActivitiesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.dashboard.limitInt' })
  @Min(1, { message: 'validation.dashboard.limitMin' })
  @Max(100, { message: 'validation.dashboard.limitMax' })
  limit?: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.dashboard.daysInt' })
  @Min(1, { message: 'validation.dashboard.daysMin' })
  @Max(90, { message: 'validation.dashboard.daysMax' })
  days?: number = 7;
}
