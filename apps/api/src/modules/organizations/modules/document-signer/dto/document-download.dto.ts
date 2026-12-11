import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsEmail, IsString, Length } from 'class-validator';

export class RequestDownloadCodeDto {
  @ApiProperty({ description: 'Email do signatário para verificação' })
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({
    description: 'Código de acesso de 6 dígitos enviado por email',
  })
  @IsNotEmpty({ message: 'validation.signing.codeRequired' })
  @IsString({ message: 'validation.signing.codeString' })
  @Length(6, 6, { message: 'validation.signing.codeLength' })
  code!: string;
}
