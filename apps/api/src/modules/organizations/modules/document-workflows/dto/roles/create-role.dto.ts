import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Nome do cargo',
    example: 'Coordenador de Projetos',
  })
  @IsString({ message: 'validation.workflows.roleNameString' })
  @IsNotEmpty({ message: 'validation.workflows.roleNameRequired' })
  @MaxLength(255, {
    message: 'validation.workflows.roleNameMax',
  })
  name!: string;

  @ApiProperty({
    description: 'Descrição do cargo',
    example: 'Responsável por coordenar projetos e equipes',
    required: false,
  })
  @IsString({ message: 'validation.documents.descriptionString' })
  @IsOptional()
  description?: string;
}
