import {
  IsNotEmpty,
  IsString,
  IsEmail,
  Length,
  Matches,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RequestSigningCodeDto {
  @ApiProperty({
    description: 'Email do signatário para confirmação',
    example: 'joao@example.com',
  })
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  email!: string;
}

export class VerifySigningCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty({ message: 'validation.signing.codeRequired' })
  @IsString({ message: 'validation.signing.codeString' })
  @Length(6, 6, { message: 'validation.signing.codeLength' })
  @Matches(/^\d{6}$/, { message: 'validation.signing.codeDigits' })
  code!: string;
}

export class ExecuteSignatureDto {
  @ApiProperty({
    description: 'Token de sessão recebido após verificação do código',
    example: 'abc123...',
  })
  @IsNotEmpty({ message: 'validation.signing.sessionTokenRequired' })
  @IsString({ message: 'validation.signing.sessionTokenString' })
  sessionToken!: string;

  @ApiProperty({
    description: 'CPF do signatário (apenas números)',
    example: '12345678901',
    minLength: 11,
    maxLength: 11,
  })
  @IsNotEmpty({ message: 'validation.signing.cpfRequired' })
  @IsString({ message: 'validation.signing.cpfString' })
  @Length(11, 11, { message: 'validation.signing.cpfLength' })
  @Matches(/^\d{11}$/, { message: 'validation.signing.cpfDigits' })
  cpf!: string;

  @ApiProperty({
    description: 'ID da imagem de assinatura personalizada (opcional)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsOptional()
  @IsUUID(4, { message: 'validation.signing.signatureImageIdUuid' })
  signatureImageId?: string;
}

export class RequestDownloadCodeDto {
  @ApiProperty({
    description: 'Email do signatário para confirmação',
    example: 'joao@example.com',
  })
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty({ message: 'validation.signing.codeRequired' })
  @IsString({ message: 'validation.signing.codeString' })
  @Length(6, 6, { message: 'validation.signing.codeLength' })
  @Matches(/^\d{6}$/, { message: 'validation.signing.codeDigits' })
  code!: string;
}
