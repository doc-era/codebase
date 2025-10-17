import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsBoolean,
  IsOptional,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePermissionSetDto {
  @ApiProperty({
    description: 'Nome do conjunto de permissões',
    example: 'Gerente de Conteúdo',
    minLength: 3,
    maxLength: 100,
  })
  @IsString({ message: 'Nome deve ser uma string' })
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @MinLength(3, { message: 'Nome deve ter pelo menos 3 caracteres' })
  @MaxLength(100, { message: 'Nome não pode exceder 100 caracteres' })
  name!: string;

  @ApiProperty({
    description: 'Descrição do conjunto de permissões',
    example: 'Gerencia conteúdo do sistema sem acesso administrativo',
    minLength: 3,
    maxLength: 255,
  })
  @IsString({ message: 'Descrição deve ser uma string' })
  @IsNotEmpty({ message: 'Descrição é obrigatória' })
  @MinLength(3, { message: 'Descrição deve ter pelo menos 3 caracteres' })
  @MaxLength(255, { message: 'Descrição não pode exceder 255 caracteres' })
  description!: string;

  @ApiProperty({
    description: 'Indica se o conjunto está ativo',
    example: true,
    required: false,
    default: true,
  })
  @IsBoolean({ message: 'isActive deve ser um boolean' })
  @IsOptional()
  isActive?: boolean;
}
