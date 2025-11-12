import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsEmail, IsString, Length } from 'class-validator';

export class RequestDownloadCodeDto {
  @ApiProperty({ description: 'Email do signatário para verificação' })
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({
    description: 'Código de acesso de 6 dígitos enviado por email',
  })
  @IsNotEmpty({ message: 'Código é obrigatório' })
  @IsString({ message: 'Código deve ser uma string' })
  @Length(6, 6, { message: 'Código deve ter exatamente 6 caracteres' })
  code!: string;
}
