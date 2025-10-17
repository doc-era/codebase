import {
  IsString,
  MinLength,
  MaxLength,
  IsBoolean,
  IsOptional,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePermissionSetDto {
  @ApiProperty({
    description: 'Nome do conjunto de permissões',
    example: 'Gerente de Conteúdo',
    minLength: 3,
    maxLength: 100,
    required: false,
  })
  @IsString({ message: 'Nome deve ser uma string' })
  @MinLength(3, { message: 'Nome deve ter pelo menos 3 caracteres' })
  @MaxLength(100, { message: 'Nome não pode exceder 100 caracteres' })
  @IsOptional()
  name?: string;

  @ApiProperty({
    description: 'Descrição do conjunto de permissões',
    example: 'Gerencia conteúdo do sistema sem acesso administrativo',
    minLength: 3,
    maxLength: 255,
    required: false,
  })
  @IsString({ message: 'Descrição deve ser uma string' })
  @MinLength(3, { message: 'Descrição deve ter pelo menos 3 caracteres' })
  @MaxLength(255, { message: 'Descrição não pode exceder 255 caracteres' })
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Indica se o conjunto está ativo',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'isActive deve ser um boolean' })
  @IsOptional()
  isActive?: boolean;
}
