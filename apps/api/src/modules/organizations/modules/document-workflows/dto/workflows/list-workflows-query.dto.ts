import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ListWorkflowsQueryDto {
  @ApiProperty({
    description: 'Número da página',
    example: 1,
    required: false,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.paginationPageInt' })
  @Min(1, { message: 'validation.documents.paginationPageMin' })
  page?: number = 1;

  @ApiProperty({
    description: 'Quantidade de itens por página',
    example: 10,
    required: false,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.paginationLimitInt' })
  @Min(1, { message: 'validation.documents.paginationLimitMin' })
  @Max(100, { message: 'validation.documents.paginationLimitMax' })
  limit?: number = 10;
}
