import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResendVerificationDto {
  @ApiProperty({
    description: 'Email do usuário',
    example: 'usuario@exemplo.com',
  })
  @IsEmail({}, { message: 'validation.auth.emailInvalidShort' })
  @IsNotEmpty({ message: 'validation.auth.emailRequired' })
  email!: string;
}
