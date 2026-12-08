import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsBoolean,
  IsInt,
  Min,
  Max,
  IsIn,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class ListCommentsQueryDto {
  @ApiPropertyOptional({
    description:
      'ID da versão do documento para filtrar comentários específicos dessa versão',
    example: 'uuid-v4',
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID da versão deve ser um UUID válido' })
  documentVersionId?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por comentários resolvidos ou não resolvidos',
    example: false,
    type: Boolean,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean({ message: 'isResolved deve ser um valor booleano' })
  isResolved?: boolean;

  @ApiPropertyOptional({
    description: 'Número da página',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Página deve ser um número inteiro' })
  @Min(1, { message: 'Página deve ser no mínimo 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Número de itens por página',
    example: 20,
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limite deve ser um número inteiro' })
  @Min(1, { message: 'Limite deve ser no mínimo 1' })
  @Max(100, { message: 'Limite deve ser no máximo 100' })
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Campo para ordenação',
    example: 'createdAt',
    default: 'createdAt',
    enum: ['createdAt'],
  })
  @IsOptional()
  @IsIn(['createdAt'], { message: 'sortBy deve ser "createdAt"' })
  sortBy?: 'createdAt' = 'createdAt';

  @ApiPropertyOptional({
    description: 'Direção da ordenação',
    example: 'DESC',
    default: 'DESC',
    enum: ['ASC', 'DESC'],
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], { message: 'sortOrder deve ser "ASC" ou "DESC"' })
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
