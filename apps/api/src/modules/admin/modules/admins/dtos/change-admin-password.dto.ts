import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChangeAdminPasswordDto {
  @ApiProperty({
    description: 'Nova senha do administrador',
    example: 'NewSecurePass123',
    minLength: 8,
    maxLength: 255,
  })
  @IsString({ message: 'Nova senha deve ser uma string' })
  @IsNotEmpty({ message: 'Nova senha é obrigatória' })
  @MinLength(8, { message: 'Nova senha deve ter no mínimo 8 caracteres' })
  @MaxLength(255, { message: 'Nova senha deve ter no máximo 255 caracteres' })
  newPassword!: string;

  @ApiProperty({
    description: 'Confirmação da nova senha',
    example: 'NewSecurePass123',
    minLength: 8,
    maxLength: 255,
  })
  @IsString({ message: 'Confirmação de senha deve ser uma string' })
  @IsNotEmpty({ message: 'Confirmação de senha é obrigatória' })
  @MinLength(8, {
    message: 'Confirmação de senha deve ter no mínimo 8 caracteres',
  })
  @MaxLength(255, {
    message: 'Confirmação de senha deve ter no máximo 255 caracteres',
  })
  confirmPassword!: string;
}
