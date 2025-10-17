import {
  IsOptional,
  IsString,
  IsBoolean,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class ListAdminsQueryDto {
  @ApiProperty({
    description: 'Número da página',
    example: 1,
    required: false,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Página deve ser no mínimo 1' })
  page?: number = 1;

  @ApiProperty({
    description: 'Quantidade de itens por página',
    example: 10,
    required: false,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Limite deve ser no mínimo 1' })
  @Max(100, { message: 'Limite deve ser no máximo 100' })
  limit?: number = 10;

  @ApiProperty({
    description: 'Busca em nome e email',
    example: 'João',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Busca deve ser uma string' })
  search?: string;

  @ApiProperty({
    description: 'Campo para ordenação',
    example: 'createdAt',
    enum: ['firstName', 'lastName', 'email', 'createdAt', 'isActive'],
    required: false,
  })
  @IsOptional()
  @IsIn(['firstName', 'lastName', 'email', 'createdAt', 'isActive'], {
    message: 'Campo de ordenação inválido',
  })
  sortBy?: string = 'createdAt';

  @ApiProperty({
    description: 'Direção da ordenação',
    example: 'DESC',
    enum: ['ASC', 'DESC'],
    required: false,
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], { message: 'Direção de ordenação inválida' })
  sortOrder?: 'ASC' | 'DESC' = 'DESC';

  @ApiProperty({
    description: 'Filtro de status ativo/inativo',
    example: true,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  isActive?: boolean;
}
