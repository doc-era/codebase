import {
  IsString,
  IsEmail,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsBoolean,
  IsOptional,
  IsArray,
  IsUUID,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateAdminDto {
  @ApiProperty({
    description: 'Email único do administrador',
    example: 'admin@example.com',
    minLength: 5,
    maxLength: 255,
    required: false,
  })
  @IsEmail({}, { message: 'Email inválido' })
  @IsNotEmpty({ message: 'Email não pode ser vazio' })
  @MinLength(5, { message: 'Email deve ter no mínimo 5 caracteres' })
  @MaxLength(255, { message: 'Email deve ter no máximo 255 caracteres' })
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: 'Primeiro nome do administrador',
    example: 'João',
    minLength: 2,
    maxLength: 100,
    required: false,
  })
  @IsString({ message: 'Primeiro nome deve ser uma string' })
  @IsNotEmpty({ message: 'Primeiro nome não pode ser vazio' })
  @MinLength(2, { message: 'Primeiro nome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'Primeiro nome deve ter no máximo 100 caracteres',
  })
  @IsOptional()
  firstName?: string;

  @ApiProperty({
    description: 'Sobrenome do administrador',
    example: 'Silva',
    minLength: 2,
    maxLength: 100,
    required: false,
  })
  @IsString({ message: 'Sobrenome deve ser uma string' })
  @IsNotEmpty({ message: 'Sobrenome não pode ser vazio' })
  @MinLength(2, { message: 'Sobrenome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, { message: 'Sobrenome deve ter no máximo 100 caracteres' })
  @IsOptional()
  lastName?: string;

  @ApiProperty({
    description: 'Status de ativação do administrador',
    example: true,
    required: false,
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({
    description:
      'Lista de IDs dos conjuntos de permissões (substitui todas as associações existentes)',
    type: [String],
    format: 'uuid',
    required: false,
    example: [
      'a1b2c3d4-e5f6-7890-1234-567890abcdef',
      'b2c3d4e5-f6a7-8901-2345-67890abcdef0',
    ],
  })
  @IsArray({ message: 'permissionSetIds deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada permissionSetId deve ser um UUID válido',
  })
  @IsOptional()
  permissionSetIds?: string[];
}
