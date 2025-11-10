import { IsNotEmpty, IsString, IsArray, ValidateNested, IsEnum, IsOptional, IsBoolean, IsInt, Min, IsEmail, IsUUID, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { SignatureFlowType } from '../../../../../database/models/signature-request.model';

export class SignaturePositionDto {
  @ApiProperty({
    description: 'Page number where the signature should be placed (1-indexed)',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  pageNumber!: number;

  @ApiProperty({
    description: 'X coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  x!: number;

  @ApiProperty({
    description: 'Y coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  y!: number;

  @ApiProperty({
    description: 'Width of the signature box in PDF points',
    example: 200,
    minimum: 50,
    required: false,
    default: 200,
  })
  @IsOptional()
  @IsNumber()
  @Min(50)
  width?: number;

  @ApiProperty({
    description: 'Height of the signature box in PDF points',
    example: 80,
    minimum: 30,
    required: false,
    default: 80,
  })
  @IsOptional()
  @IsNumber()
  @Min(30)
  height?: number;
}

export class SignerDto {
  @ApiProperty({
    description: 'User ID for organization members (optional for external users)',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({
    description: 'Email of the signer',
    example: 'john@example.com',
  })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Name of the signer',
    example: 'John Doe',
  })
  @IsNotEmpty()
  @IsString()
  name!: string;

  @ApiProperty({
    description: 'Whether this is an external user (not an organization member)',
    default: false,
  })
  @IsBoolean()
  isExternal!: boolean;

  @ApiProperty({
    description: 'Order of signing for sequential flow (0-based)',
    default: 0,
  })
  @IsInt()
  @Min(0)
  order!: number;

  @ApiProperty({
    description: 'Optional custom position for the signature on the PDF. If not provided, signature will be placed in the default location (footer of all pages)',
    required: false,
    type: SignaturePositionDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SignaturePositionDto)
  signaturePosition?: SignaturePositionDto;
}

export class CreateSignatureRequestDto {
  @ApiProperty({
    description: 'ID of the document version to be signed',
  })
  @IsNotEmpty()
  @IsUUID()
  documentVersionId!: string;

  @ApiProperty({
    description: 'Type of signature flow',
    enum: SignatureFlowType,
    example: SignatureFlowType.PARALLEL,
  })
  @IsNotEmpty()
  @IsEnum(SignatureFlowType)
  flowType!: SignatureFlowType;

  @ApiProperty({
    description: 'List of signers',
    type: [SignerDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SignerDto)
  signers!: SignerDto[];

  @ApiProperty({
    description: 'Optional message for signers',
    required: false,
  })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiProperty({
    description: 'Password for password-protected PDF documents. Required if the PDF is password-protected.',
    required: false,
  })
  @IsOptional()
  @IsString()
  pdfPassword?: string;

  @ApiProperty({
    description: 'Optional expiration date for the signature request',
    required: false,
  })
  @IsOptional()
  @IsString()
  expiresAt?: string;
}

