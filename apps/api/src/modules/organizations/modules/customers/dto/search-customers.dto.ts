import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchCustomersDto {
  @ApiProperty({
    description: 'Termo de busca',
    example: 'João',
  })
  @IsString({ message: 'Query deve ser uma string' })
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
  @IsInt({ message: 'Limit deve ser um número inteiro' })
  @Min(1, { message: 'Limit deve ser pelo menos 1' })
  @Max(50, { message: 'Limit deve ser no máximo 50' })
  limit?: number;
}

