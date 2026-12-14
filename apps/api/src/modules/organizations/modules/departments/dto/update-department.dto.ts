import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, MinLength, MaxLength } from 'class-validator';

export class UpdateDepartmentDto {
  @ApiPropertyOptional({
    description: 'Nome do departamento',
    example: 'Tecnologia',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'validation.organizations.nameMustBeString' })
  @MinLength(2, { message: 'validation.organizations.nameMin' })
  @MaxLength(100, { message: 'validation.organizations.nameMax' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Descrição do departamento',
    example: 'Departamento responsável pela área de tecnologia',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'validation.organizations.descriptionMustBeString' })
  @MaxLength(500, { message: 'validation.departments.descriptionMax500' })
  description?: string;
}
