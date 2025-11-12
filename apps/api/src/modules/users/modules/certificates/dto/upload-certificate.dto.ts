import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadCertificateDto {
  @ApiProperty({
    description: 'P12/PFX certificate file in base64 format',
    example: 'MIIKZAIBAzCCCiAGCSqGSIb3DQEHAaCC...',
  })
  @IsString({ message: 'Arquivo do certificado deve ser uma string' })
  @IsNotEmpty({ message: 'Arquivo do certificado é obrigatório' })
  certificateFile!: string;

  @ApiProperty({
    description: 'Password for the certificate',
    example: 'MySecurePassword123!',
  })
  @IsString({ message: 'Senha deve ser uma string' })
  @IsNotEmpty({ message: 'Senha é obrigatória' })
  password!: string;

  @ApiProperty({
    description: 'Friendly name for the certificate',
    example: 'Meu Certificado e-CPF',
    minLength: 1,
    maxLength: 255,
  })
  @IsString({ message: 'Nome deve ser uma string' })
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @MinLength(1, { message: 'Nome deve ter pelo menos 1 caractere' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name!: string;
}

