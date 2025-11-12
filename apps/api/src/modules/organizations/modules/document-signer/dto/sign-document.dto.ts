import {
  IsNotEmpty,
  IsString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';

export class SignDocumentDto {
  @ApiProperty({
    description: 'Email of the signer',
    example: 'john@example.com',
  })
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  email!: string;

  @ApiProperty({
    description: 'Password for authentication (always required)',
    example: 'SecurePassword123',
  })
  @IsNotEmpty({ message: 'Senha é obrigatória' })
  @IsString({ message: 'Senha deve ser uma string' })
  password!: string;

  @ApiProperty({
    description: 'Authentication method for signing',
    enum: SignatureAuthMethod,
    default: SignatureAuthMethod.EMAIL_PASSWORD,
    required: false,
  })
  @IsOptional()
  @IsEnum(SignatureAuthMethod, {
    message: 'Método de autenticação deve ser um valor válido',
  })
  authenticationMethod?: SignatureAuthMethod;

  @ApiProperty({
    description:
      'Certificate ID to use for digital signature (required if authenticationMethod is CERTIFICATE)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: false,
  })
  @ValidateIf((o) => o.authenticationMethod === SignatureAuthMethod.CERTIFICATE)
  @IsNotEmpty({
    message:
      'ID do certificado é obrigatório ao usar autenticação por certificado',
  })
  @IsUUID('4', { message: 'ID do certificado deve ser um UUID válido' })
  certificateId?: string;
}
