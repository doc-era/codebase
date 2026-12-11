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
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  email!: string;

  @ApiProperty({
    description: 'Password for authentication (always required)',
    example: 'SecurePassword123',
  })
  @IsNotEmpty({ message: 'validation.signing.passwordRequired' })
  @IsString({ message: 'validation.signing.passwordString' })
  password!: string;

  @ApiProperty({
    description: 'Authentication method for signing',
    enum: SignatureAuthMethod,
    default: SignatureAuthMethod.EMAIL_PASSWORD,
    required: false,
  })
  @IsOptional()
  @IsEnum(SignatureAuthMethod, {
    message: 'validation.signing.authMethodValid',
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
    message: 'validation.signing.certificateIdRequired',
  })
  @IsUUID('4', { message: 'validation.signing.certificateIdUuid' })
  certificateId?: string;
}
