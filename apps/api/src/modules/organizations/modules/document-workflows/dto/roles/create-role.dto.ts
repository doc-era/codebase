import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Nome do cargo',
    example: 'Coordenador de Projetos',
  })
  @IsString()
  @IsNotEmpty({ message: 'Nome do cargo é obrigatório' })
  @MaxLength(255, {
    message: 'Nome do cargo deve ter no máximo 255 caracteres',
  })
  name!: string;

  @ApiProperty({
    description: 'Descrição do cargo',
    example: 'Responsável por coordenar projetos e equipes',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;
}
