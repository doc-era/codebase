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
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Password for authentication (always required)',
    example: 'SecurePassword123',
  })
  @IsNotEmpty()
  @IsString()
  password!: string;

  @ApiProperty({
    description: 'Authentication method for signing',
    enum: SignatureAuthMethod,
    default: SignatureAuthMethod.EMAIL_PASSWORD,
    required: false,
  })
  @IsOptional()
  @IsEnum(SignatureAuthMethod)
  authenticationMethod?: SignatureAuthMethod;

  @ApiProperty({
    description:
      'Certificate ID to use for digital signature (required if authenticationMethod is CERTIFICATE)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: false,
  })
  @ValidateIf((o) => o.authenticationMethod === SignatureAuthMethod.CERTIFICATE)
  @IsNotEmpty({ message: 'Certificate ID is required when using certificate authentication' })
  @IsUUID('4', { message: 'Certificate ID must be a valid UUID' })
  certificateId?: string;
}

