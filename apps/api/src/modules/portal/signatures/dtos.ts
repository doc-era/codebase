import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DeclinePortalSignatureDto {
  @ApiProperty({ maxLength: 500 })
  @IsString({ message: 'validation.signing.reasonString' })
  @IsNotEmpty({ message: 'validation.signing.reasonRequired' })
  @MaxLength(500, { message: 'validation.portal.signatures.reasonMax' })
  reason!: string;
}

export class SignPortalSignatureDto {
  @ApiProperty({
    description: 'CPF typed by the signer (with or without the mask)',
    example: '529.982.247-25',
  })
  @IsString({ message: 'validation.signing.cpfString' })
  @IsNotEmpty({ message: 'validation.signing.cpfRequired' })
  @MaxLength(20, { message: 'validation.portal.signatures.cpfInvalid' })
  cpf!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'validation.portal.signatures.signatureImageInvalid',
  })
  signatureImageId?: string;
}

export class PortalSignatureFileQueryDto {
  @IsOptional()
  @IsIn(['inline', 'attachment'])
  disposition?: 'inline' | 'attachment' = 'inline';
}
