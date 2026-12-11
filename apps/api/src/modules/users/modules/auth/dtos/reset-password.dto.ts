import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token de redefinição de senha',
    example: 'abc123def456ghi789',
  })
  @IsString({ message: 'validation.portal.auth.tokenString' })
  @IsNotEmpty({ message: 'validation.portal.auth.tokenRequired' })
  token!: string;

  @ApiProperty({
    description: 'Nova senha',
    example: 'NovaSenhaSegura123!',
    minLength: 8,
  })
  @IsString({ message: 'validation.portal.auth.passwordString' })
  @IsNotEmpty({ message: 'validation.portal.auth.passwordRequired' })
  @MinLength(8, { message: 'validation.portal.auth.passwordMin' })
  @MaxLength(255, { message: 'validation.portal.auth.passwordMax' })
  newPassword!: string;
}
