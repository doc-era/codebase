import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsBoolean,
  IsInt,
  Min,
  Max,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ListCustomersQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page deve ser um número inteiro' })
  @Min(1, { message: 'Page deve ser pelo menos 1' })
  page?: number;

  @ApiPropertyOptional({
    description: 'Número de itens por página',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit deve ser um número inteiro' })
  @Min(1, { message: 'Limit deve ser pelo menos 1' })
  @Max(100, { message: 'Limit deve ser no máximo 100' })
  limit?: number;

  @ApiPropertyOptional({
    description: 'Busca por nome, email, telefone ou documento',
    example: 'João',
  })
  @IsOptional()
  @IsString({ message: 'Search deve ser uma string' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por status ativo',
    example: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Campo para ordenação',
    example: 'name',
    enum: ['name', 'createdAt', 'updatedAt'],
    default: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'createdAt', 'updatedAt'], {
    message: 'SortBy deve ser name, createdAt ou updatedAt',
  })
  sortBy?: 'name' | 'createdAt' | 'updatedAt';

  @ApiPropertyOptional({
    description: 'Ordem de classificação',
    example: 'ASC',
    enum: ['ASC', 'DESC'],
    default: 'ASC',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], {
    message: 'SortOrder deve ser ASC ou DESC',
  })
  sortOrder?: 'ASC' | 'DESC';
}

