import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class GetProductsQueryDto {
  @ApiPropertyOptional({
    description: 'Number of products to return',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Number of products to skip',
    minimum: 0,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({
    description: 'Field to order by',
    enum: ['createdAt', 'productName', 'priceMin', 'priceMax'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(['createdAt', 'productName', 'priceMin', 'priceMax'])
  orderBy?: 'createdAt' | 'productName' | 'priceMin' | 'priceMax' = 'createdAt';

  @ApiPropertyOptional({
    description: 'Order direction',
    enum: ['ASC', 'DESC'],
    default: 'DESC',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  orderDirection?: 'ASC' | 'DESC' = 'DESC';
}
