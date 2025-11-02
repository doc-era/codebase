import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadCertificateDto {
  @ApiProperty({
    description: 'P12/PFX certificate file in base64 format',
    example: 'MIIKZAIBAzCCCiAGCSqGSIb3DQEHAaCC...',
  })
  @IsString()
  @IsNotEmpty()
  certificateFile!: string;

  @ApiProperty({
    description: 'Password for the certificate',
    example: 'MySecurePassword123!',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({
    description: 'Friendly name for the certificate',
    example: 'Meu Certificado e-CPF',
    minLength: 1,
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(255)
  name!: string;
}

