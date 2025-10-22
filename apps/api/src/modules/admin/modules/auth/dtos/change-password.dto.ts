import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';

export class ChangeOwnPasswordDto {
  @ApiProperty({
    description: 'Senha atual do administrador',
    example: 'SenhaAtual123!',
    minLength: 8,
  })
  @IsNotEmpty({ message: 'A senha atual é obrigatória' })
  @IsString()
  currentPassword!: string;

  @ApiProperty({
    description: 'Nova senha do administrador',
    example: 'NovaSenha123!',
    minLength: 8,
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'A nova senha é obrigatória' })
  @IsString()
  @MinLength(8, { message: 'A nova senha deve ter no mínimo 8 caracteres' })
  @MaxLength(255, {
    message: 'A nova senha deve ter no máximo 255 caracteres',
  })
  newPassword!: string;
}
