import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({
    description: 'Senha atual do usuário',
    example: 'SenhaAtual123!',
    minLength: 8,
  })
  @IsNotEmpty({ message: 'validation.auth.currentPasswordRequired' })
  @IsString({ message: 'validation.auth.currentPasswordString' })
  currentPassword!: string;

  @ApiProperty({
    description: 'Nova senha do usuário',
    example: 'NovaSenha123!',
    minLength: 8,
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'validation.auth.newPasswordRequired' })
  @IsString({ message: 'validation.auth.newPasswordString' })
  @MinLength(8, { message: 'validation.auth.newPasswordMin' })
  @MaxLength(255, {
    message: 'validation.auth.newPasswordMax',
  })
  newPassword!: string;
}
