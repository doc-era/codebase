import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class UpdateRoleDto {
  @ApiProperty({
    description: 'Nome do cargo',
    example: 'Coordenador de Projetos',
    required: false,
  })
  @IsString({ message: 'Nome do cargo deve ser uma string' })
  @IsOptional()
  @MaxLength(255, {
    message: 'Nome do cargo deve ter no máximo 255 caracteres',
  })
  name?: string;

  @ApiProperty({
    description: 'Descrição do cargo',
    example: 'Responsável por coordenar projetos e equipes',
    required: false,
  })
  @IsString({ message: 'Descrição deve ser uma string' })
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Se o cargo está ativo',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  @IsOptional()
  isActive?: boolean;
}
