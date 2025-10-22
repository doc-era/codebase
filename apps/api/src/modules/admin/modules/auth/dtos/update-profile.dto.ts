import { ApiProperty } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  IsEmail,
} from 'class-validator';

export class UpdateAdminProfileDto {
  @ApiProperty({
    description: 'Email do administrador',
    example: 'admin@exemplo.com',
    required: false,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email deve ser válido' })
  email?: string;

  @ApiProperty({
    description: 'Primeiro nome do administrador',
    example: 'João',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O primeiro nome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'O primeiro nome deve ter no máximo 100 caracteres',
  })
  firstName?: string;

  @ApiProperty({
    description: 'Sobrenome do administrador',
    example: 'Silva',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O sobrenome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'O sobrenome deve ter no máximo 100 caracteres',
  })
  lastName?: string;
}
