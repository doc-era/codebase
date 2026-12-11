import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchCustomersDto {
  @ApiProperty({
    description: 'Termo de busca',
    example: 'João',
  })
  @IsString({ message: 'validation.documents.queryString' })
  query!: string;

  @ApiPropertyOptional({
    description: 'Número máximo de resultados',
    example: 10,
    minimum: 1,
    maximum: 50,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.limitInt' })
  @Min(1, { message: 'validation.customers.limitMin' })
  @Max(50, { message: 'validation.customers.limitMax50' })
  limit?: number;
}
