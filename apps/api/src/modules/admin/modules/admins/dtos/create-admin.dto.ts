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

export class CreateAdminDto {
  @ApiProperty({
    description: 'Email único do administrador',
    example: 'admin@example.com',
    minLength: 5,
    maxLength: 255,
  })
  @IsEmail({}, { message: 'Email inválido' })
  @IsNotEmpty({ message: 'Email é obrigatório' })
  @MinLength(5, { message: 'Email deve ter no mínimo 5 caracteres' })
  @MaxLength(255, { message: 'Email deve ter no máximo 255 caracteres' })
  email!: string;

  @ApiProperty({
    description: 'Senha do administrador',
    example: 'SecurePass123',
    minLength: 8,
    maxLength: 255,
  })
  @IsString({ message: 'Senha deve ser uma string' })
  @IsNotEmpty({ message: 'Senha é obrigatória' })
  @MinLength(8, { message: 'Senha deve ter no mínimo 8 caracteres' })
  @MaxLength(255, { message: 'Senha deve ter no máximo 255 caracteres' })
  password!: string;

  @ApiProperty({
    description: 'Primeiro nome do administrador',
    example: 'João',
    minLength: 2,
    maxLength: 100,
  })
  @IsString({ message: 'Primeiro nome deve ser uma string' })
  @IsNotEmpty({ message: 'Primeiro nome é obrigatório' })
  @MinLength(2, { message: 'Primeiro nome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'Primeiro nome deve ter no máximo 100 caracteres',
  })
  firstName!: string;

  @ApiProperty({
    description: 'Sobrenome do administrador',
    example: 'Silva',
    minLength: 2,
    maxLength: 100,
  })
  @IsString({ message: 'Sobrenome deve ser uma string' })
  @IsNotEmpty({ message: 'Sobrenome é obrigatório' })
  @MinLength(2, { message: 'Sobrenome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, { message: 'Sobrenome deve ter no máximo 100 caracteres' })
  lastName!: string;

  @ApiProperty({
    description: 'Status de ativação do administrador',
    example: true,
    required: false,
    default: true,
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  @IsOptional()
  isActive?: boolean = true;

  @ApiProperty({
    description: 'Lista de IDs dos conjuntos de permissões',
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
