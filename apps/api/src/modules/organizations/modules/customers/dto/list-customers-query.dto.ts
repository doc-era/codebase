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
  @IsInt({ message: 'validation.documents.pageInt' })
  @Min(1, { message: 'validation.customers.pageMin' })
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
  @IsInt({ message: 'validation.documents.limitInt' })
  @Min(1, { message: 'validation.customers.limitMin' })
  @Max(100, { message: 'validation.documents.limitMax' })
  limit?: number;

  @ApiPropertyOptional({
    description: 'Busca por nome, email, telefone ou documento',
    example: 'João',
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.searchString' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por status ativo',
    example: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Campo para ordenação',
    example: 'name',
    enum: ['name', 'createdAt', 'updatedAt'],
    default: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'createdAt', 'updatedAt'], {
    message: 'validation.customers.sortByValid',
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
    message: 'validation.customers.sortOrderValid',
  })
  sortOrder?: 'ASC' | 'DESC';
}
