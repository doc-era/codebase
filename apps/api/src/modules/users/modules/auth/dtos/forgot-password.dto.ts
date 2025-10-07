import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Endereço de email do usuário',
    example: 'usuario@exemplo.com',
  })
  @IsEmail({}, { message: 'Por favor, forneça um endereço de email válido' })
  @IsNotEmpty({ message: 'Email é obrigatório' })
  email!: string;
}
