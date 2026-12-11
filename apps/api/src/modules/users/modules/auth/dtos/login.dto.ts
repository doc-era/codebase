import {
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: 'Endereço de email do usuário',
    example: 'usuario@exemplo.com',
  })
  @IsEmail({}, { message: 'validation.auth.emailInvalid' })
  @IsNotEmpty({ message: 'validation.auth.emailRequired' })
  email!: string;

  @ApiProperty({
    description: 'Senha do usuário',
    example: 'SenhaSegura123!',
  })
  @IsString({ message: 'validation.portal.auth.passwordString' })
  @IsNotEmpty({ message: 'validation.portal.auth.passwordRequired' })
  @MinLength(1, { message: 'validation.portal.auth.passwordRequired' })
  @MaxLength(255, { message: 'validation.portal.auth.passwordMax' })
  password!: string;
}
