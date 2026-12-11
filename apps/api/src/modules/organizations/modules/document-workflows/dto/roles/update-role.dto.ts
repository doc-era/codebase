import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class UpdateRoleDto {
  @ApiProperty({
    description: 'Nome do cargo',
    example: 'Coordenador de Projetos',
    required: false,
  })
  @IsString({ message: 'validation.workflows.roleNameString' })
  @IsOptional()
  @MaxLength(255, {
    message: 'validation.workflows.roleNameMax',
  })
  name?: string;

  @ApiProperty({
    description: 'Descrição do cargo',
    example: 'Responsável por coordenar projetos e equipes',
    required: false,
  })
  @IsString({ message: 'validation.documents.descriptionString' })
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Se o cargo está ativo',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  @IsOptional()
  isActive?: boolean;
}
