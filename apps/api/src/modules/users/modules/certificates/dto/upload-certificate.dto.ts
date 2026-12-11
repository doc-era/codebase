import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadCertificateDto {
  @ApiProperty({
    description: 'P12/PFX certificate file in base64 format',
    example: 'MIIKZAIBAzCCCiAGCSqGSIb3DQEHAaCC...',
  })
  @IsString({ message: 'validation.certificates.fileString' })
  @IsNotEmpty({ message: 'validation.certificates.fileRequired' })
  certificateFile!: string;

  @ApiProperty({
    description: 'Password for the certificate',
    example: 'MySecurePassword123!',
  })
  @IsString({ message: 'validation.certificates.passwordString' })
  @IsNotEmpty({ message: 'validation.certificates.passwordRequired' })
  password!: string;

  @ApiProperty({
    description: 'Friendly name for the certificate',
    example: 'Meu Certificado e-CPF',
    minLength: 1,
    maxLength: 255,
  })
  @IsString({ message: 'validation.certificates.nameString' })
  @IsNotEmpty({ message: 'validation.certificates.nameRequired' })
  @MinLength(1, { message: 'validation.certificates.nameMin' })
  @MaxLength(255, { message: 'validation.certificates.nameMax' })
  name!: string;
}
