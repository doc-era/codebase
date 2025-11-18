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
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  email!: string;
}

export class VerifySigningCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty({ message: 'Código é obrigatório' })
  @IsString({ message: 'Código deve ser uma string' })
  @Length(6, 6, { message: 'Código deve ter exatamente 6 caracteres' })
  @Matches(/^\d{6}$/, { message: 'Código deve conter 6 dígitos numéricos' })
  code!: string;
}

export class ExecuteSignatureDto {
  @ApiProperty({
    description: 'Token de sessão recebido após verificação do código',
    example: 'abc123...',
  })
  @IsNotEmpty({ message: 'Token de sessão é obrigatório' })
  @IsString({ message: 'Token de sessão deve ser uma string' })
  sessionToken!: string;

  @ApiProperty({
    description: 'CPF do signatário (apenas números)',
    example: '12345678901',
    minLength: 11,
    maxLength: 11,
  })
  @IsNotEmpty({ message: 'CPF é obrigatório' })
  @IsString({ message: 'CPF deve ser uma string' })
  @Length(11, 11, { message: 'CPF deve ter exatamente 11 caracteres' })
  @Matches(/^\d{11}$/, { message: 'CPF deve conter 11 dígitos numéricos' })
  cpf!: string;

  @ApiProperty({
    description: 'ID da imagem de assinatura personalizada (opcional)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsOptional()
  @IsUUID(4, { message: 'signatureImageId deve ser um UUID válido' })
  signatureImageId?: string;
}

export class RequestDownloadCodeDto {
  @ApiProperty({
    description: 'Email do signatário para confirmação',
    example: 'joao@example.com',
  })
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  email!: string;
}

export class VerifyDownloadCodeDto {
  @ApiProperty({
    description: 'Código de 6 dígitos recebido por email',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  @IsNotEmpty({ message: 'Código é obrigatório' })
  @IsString({ message: 'Código deve ser uma string' })
  @Length(6, 6, { message: 'Código deve ter exatamente 6 caracteres' })
  @Matches(/^\d{6}$/, { message: 'Código deve conter 6 dígitos numéricos' })
  code!: string;
}
