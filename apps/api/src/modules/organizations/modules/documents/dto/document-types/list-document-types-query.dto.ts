import { IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class ListDocumentTypesQueryDto {
  @ApiProperty({
    description: 'Termo de busca para filtrar por nome',
    required: false,
    example: 'Contrato',
  })
  @IsOptional()
  @IsString({ message: 'validation.documents.searchString' })
  search?: string;

  @ApiProperty({
    description: 'Número da página',
    required: false,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.paginationPageInt' })
  @Min(1, { message: 'validation.documents.paginationPageMin' })
  page?: number;

  @ApiProperty({
    description: 'Quantidade de itens por página',
    required: false,
    default: 10,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.paginationLimitInt' })
  @Min(1, { message: 'validation.documents.paginationLimitMin' })
  limit?: number;
}
