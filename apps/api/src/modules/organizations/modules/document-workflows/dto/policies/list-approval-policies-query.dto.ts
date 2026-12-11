import { ApiProperty } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ListApprovalPoliciesQueryDto {
  @ApiProperty({
    description: 'Número da página',
    example: 1,
    required: false,
    default: 1,
  })
  @IsNumber({}, { message: 'validation.workflows.pageNumber' })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'validation.documents.paginationPageMin' })
  page?: number;

  @ApiProperty({
    description: 'Itens por página',
    example: 20,
    required: false,
    default: 20,
  })
  @IsNumber({}, { message: 'validation.workflows.limitNumber' })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'validation.documents.paginationLimitMin' })
  limit?: number;

  @ApiProperty({
    description: 'Buscar por nome ou descrição',
    example: 'contrato',
    required: false,
  })
  @IsString({ message: 'validation.documents.searchString' })
  @IsOptional()
  search?: string;

  @ApiProperty({
    description: 'Filtrar por status ativo/inativo',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  @IsOptional()
  @Type(() => Boolean)
  isActive?: boolean;
}
