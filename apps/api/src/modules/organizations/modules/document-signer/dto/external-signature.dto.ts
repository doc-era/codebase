import {
  IsNotEmpty,
  IsString,
  IsEmail,
  Length,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RequestSigningCodeDto {
  @ApiProperty({
    description: 'Email do signatário para confirmação',
    example: 'joao@example.com',
  })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}

export class VerifySigningCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'Código deve conter 6 dígitos numéricos' })
  code!: string;
}

export class ExecuteSignatureDto {
  @ApiProperty({
    description: 'Token de sessão recebido após verificação do código',
    example: 'abc123...',
  })
  @IsNotEmpty()
  @IsString()
  sessionToken!: string;

  @ApiProperty({
    description: 'CPF do signatário (apenas números)',
    example: '12345678901',
    minLength: 11,
    maxLength: 11,
  })
  @IsNotEmpty()
  @IsString()
  @Length(11, 11)
  @Matches(/^\d{11}$/, { message: 'CPF deve conter 11 dígitos numéricos' })
  cpf!: string;
}

export class RequestDownloadCodeDto {
  @ApiProperty({
    description: 'Email do signatário para confirmação',
    example: 'joao@example.com',
  })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty()
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'Código deve conter 6 dígitos numéricos' })
  code!: string;
}

