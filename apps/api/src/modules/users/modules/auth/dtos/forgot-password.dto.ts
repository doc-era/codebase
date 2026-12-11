import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Endereço de email do usuário',
    example: 'usuario@exemplo.com',
  })
  @IsEmail({}, { message: 'validation.auth.emailInvalid' })
  @IsNotEmpty({ message: 'validation.auth.emailRequired' })
  email!: string;
}
