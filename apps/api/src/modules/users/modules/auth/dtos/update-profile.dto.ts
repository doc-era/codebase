import { ApiProperty } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({
    description: 'Primeiro nome do usuário',
    example: 'João',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'O primeiro nome deve ser uma string' })
  @MinLength(2, { message: 'O primeiro nome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'O primeiro nome deve ter no máximo 100 caracteres',
  })
  firstName?: string;

  @ApiProperty({
    description: 'Sobrenome do usuário',
    example: 'Silva',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'O sobrenome deve ser uma string' })
  @MinLength(2, { message: 'O sobrenome deve ter no mínimo 2 caracteres' })
  @MaxLength(100, {
    message: 'O sobrenome deve ter no máximo 100 caracteres',
  })
  lastName?: string;

  @ApiProperty({
    description: 'Telefone do usuário (formato internacional)',
    example: '+5511999999999',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'O telefone deve ser uma string' })
  @Matches(/^[+]?[1-9][\d]{0,15}$/, {
    message: 'O telefone deve estar no formato internacional válido',
  })
  phone?: string;
}
