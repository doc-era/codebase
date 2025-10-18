import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GetRecentActivitiesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit deve ser um número inteiro' })
  @Min(1, { message: 'Limit deve ser no mínimo 1' })
  @Max(100, { message: 'Limit deve ser no máximo 100' })
  limit?: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Days deve ser um número inteiro' })
  @Min(1, { message: 'Days deve ser no mínimo 1' })
  @Max(90, { message: 'Days deve ser no máximo 90' })
  days?: number = 7;
}
