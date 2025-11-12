import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SubmitBiometricVerificationDto {
  @ApiProperty({
    description: 'Verification token from QR code',
    example: 'a1b2c3d4e5f6...',
  })
  @IsNotEmpty()
  @IsString()
  token!: string;

  @ApiProperty({
    description: 'Document photo file',
    type: 'string',
    format: 'binary',
  })
  documentPhoto!: Express.Multer.File;

  @ApiProperty({
    description: 'Selfie photo file',
    type: 'string',
    format: 'binary',
  })
  selfiePhoto!: Express.Multer.File;
}

