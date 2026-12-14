import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ListDepartmentsQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.departments.pageInt' })
  @Min(1, { message: 'validation.organizations.pageMin' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de itens por página',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.departments.limitInt' })
  @Min(1, { message: 'validation.organizations.limitMin' })
  @Max(100, { message: 'validation.organizations.limitMax' })
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Termo de busca para filtrar pelo nome do departamento',
    example: 'Tecnologia',
  })
  @IsOptional()
  @IsString({ message: 'validation.departments.searchTermString' })
  search?: string;
}
