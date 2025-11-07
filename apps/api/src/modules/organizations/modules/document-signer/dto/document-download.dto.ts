import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsEmail, IsString, Length } from 'class-validator';

export class RequestDownloadCodeDto {
  @ApiProperty({ description: 'Email do signatário para verificação' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({ description: 'Código de acesso de 6 dígitos enviado por email' })
  @IsNotEmpty()
  @IsString()
  @Length(6, 6)
  code!: string;
}









