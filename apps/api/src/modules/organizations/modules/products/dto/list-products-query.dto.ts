import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class ListProductsQueryDto {
  @ApiPropertyOptional({
    description: 'Página atual',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.products.pageInt' })
  @Min(1, { message: 'validation.products.pageMin' })
  page?: number;

  @ApiPropertyOptional({
    description: 'Limite de itens por página',
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.products.limitInt' })
  @Min(1, { message: 'validation.products.limitMin' })
  @Max(100, { message: 'validation.products.limitMax' })
  limit?: number;

  @ApiPropertyOptional({
    description: 'Termo de busca (pesquisa em nome, descrição e slug)',
    example: 'premium',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
