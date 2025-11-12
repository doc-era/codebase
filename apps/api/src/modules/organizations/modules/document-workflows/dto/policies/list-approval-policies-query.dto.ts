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
  @IsNumber({}, { message: 'Página deve ser um número' })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Página deve ser no mínimo 1' })
  page?: number;

  @ApiProperty({
    description: 'Itens por página',
    example: 20,
    required: false,
    default: 20,
  })
  @IsNumber({}, { message: 'Limite deve ser um número' })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Limite deve ser no mínimo 1' })
  limit?: number;

  @ApiProperty({
    description: 'Buscar por nome ou descrição',
    example: 'contrato',
    required: false,
  })
  @IsString({ message: 'Termo de busca deve ser uma string' })
  @IsOptional()
  search?: string;

  @ApiProperty({
    description: 'Filtrar por status ativo/inativo',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  @IsOptional()
  @Type(() => Boolean)
  isActive?: boolean;
}
