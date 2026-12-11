import {
  IsNotEmpty,
  IsString,
  IsArray,
  ValidateNested,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  IsEmail,
  IsUUID,
  IsNumber,
  MaxLength,
  IsIn,
} from 'class-validator';
import { locales, type Locale } from '@doc-era/i18n';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SignatureFlowType } from '../../../../../database/models/signature-request.model';

export class SignaturePositionDto {
  @ApiProperty({
    description: 'Page number where the signature should be placed (1-indexed)',
    example: 1,
    minimum: 1,
  })
  @IsInt({ message: 'validation.signing.pageNumberInt' })
  @Min(1, { message: 'validation.signing.pageNumberMin' })
  pageNumber!: number;

  @ApiProperty({
    description: 'X coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber({}, { message: 'validation.signing.xNumber' })
  @Min(0, { message: 'validation.signing.xMin' })
  x!: number;

  @ApiProperty({
    description: 'Y coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber({}, { message: 'validation.signing.yNumber' })
  @Min(0, { message: 'validation.signing.yMin' })
  y!: number;

  @ApiProperty({
    description: 'Width of the signature box in PDF points',
    example: 200,
    minimum: 50,
    required: false,
    default: 200,
  })
  @IsOptional()
  @IsNumber({}, { message: 'validation.signing.widthNumber' })
  @Min(50, { message: 'validation.signing.widthMin' })
  width?: number;

  @ApiProperty({
    description: 'Height of the signature box in PDF points',
    example: 80,
    minimum: 30,
    required: false,
    default: 80,
  })
  @IsOptional()
  @IsNumber({}, { message: 'validation.signing.heightNumber' })
  @Min(30, { message: 'validation.signing.heightMin' })
  height?: number;
}

export class SignerDto {
  @ApiProperty({
    description:
      'User ID for organization members (optional for external users)',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'validation.signing.userIdUuid' })
  userId?: string;

  @ApiProperty({
    description:
      'Client (customer) of the organization signing as an external signer; signing emails link to the client portal when the client has an active account',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'validation.signing.customerIdUuid' })
  customerId?: string;

  @ApiProperty({
    description: 'Email of the signer',
    example: 'john@example.com',
  })
  @IsNotEmpty({ message: 'validation.signing.emailRequired' })
  @IsEmail({}, { message: 'validation.signing.emailInvalid' })
  email!: string;

  @ApiProperty({
    description: 'Name of the signer',
    example: 'John Doe',
  })
  @IsNotEmpty({ message: 'validation.signing.nameRequired' })
  @IsString({ message: 'validation.signing.nameString' })
  name!: string;

  @ApiProperty({
    description:
      'Whether this is an external user (not an organization member)',
    default: false,
  })
  @IsBoolean({ message: 'validation.signing.isExternalBoolean' })
  isExternal!: boolean;

  @ApiProperty({
    description: 'Order of signing for sequential flow (0-based)',
    default: 0,
  })
  @IsInt({ message: 'validation.signing.orderInt' })
  @Min(0, { message: 'validation.signing.orderMin' })
  order!: number;

  @ApiProperty({
    description:
      'Optional label for the signer (e.g., "Proprietário", "Inquilino")',
    required: false,
    example: 'Proprietário',
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.labelString' })
  @MaxLength(255, { message: 'validation.signing.labelMax' })
  label?: string;

  @ApiPropertyOptional({
    description:
      'Language of the signing page and emails for this signer; omitted = the client language (client signers) or the organization default',
    enum: locales,
  })
  @IsOptional()
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language?: Locale;

  @ApiProperty({
    description:
      'Optional custom position for the signature on the PDF. If not provided, signature will be placed in the default location (footer of all pages)',
    required: false,
    type: SignaturePositionDto,
  })
  @IsOptional()
  @ValidateNested({ message: 'validation.signing.positionValid' })
  @Type(() => SignaturePositionDto)
  signaturePosition?: SignaturePositionDto;
}

export class CreateSignatureRequestDto {
  @ApiProperty({
    description: 'ID of the document version to be signed',
  })
  @IsNotEmpty({ message: 'validation.signing.versionIdRequired' })
  @IsUUID('4', { message: 'validation.signing.versionIdUuid' })
  documentVersionId!: string;

  @ApiProperty({
    description: 'Type of signature flow',
    enum: SignatureFlowType,
    example: SignatureFlowType.PARALLEL,
  })
  @IsNotEmpty({ message: 'validation.signing.flowTypeRequired' })
  @IsEnum(SignatureFlowType, {
    message: 'validation.signing.flowTypeValid',
  })
  flowType!: SignatureFlowType;

  @ApiProperty({
    description: 'List of signers',
    type: [SignerDto],
  })
  @IsArray({ message: 'validation.signing.signersArray' })
  @ValidateNested({ each: true })
  @Type(() => SignerDto)
  signers!: SignerDto[];

  @ApiProperty({
    description: 'Optional message for signers',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.messageString' })
  message?: string;

  @ApiProperty({
    description:
      'Password for password-protected PDF documents. Required if the PDF is password-protected.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.pdfPasswordString' })
  pdfPassword?: string;

  @ApiProperty({
    description: 'Optional expiration date for the signature request',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.expiresAtString' })
  expiresAt?: string;
}
