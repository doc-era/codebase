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
  @IsInt({ message: 'Número da página deve ser um número inteiro' })
  @Min(1, { message: 'Número da página deve ser no mínimo 1' })
  pageNumber!: number;

  @ApiProperty({
    description: 'X coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber({}, { message: 'Coordenada X deve ser um número' })
  @Min(0, { message: 'Coordenada X deve ser no mínimo 0' })
  x!: number;

  @ApiProperty({
    description: 'Y coordinate in PDF points for signature placement',
    example: 50,
    minimum: 0,
  })
  @IsNumber({}, { message: 'Coordenada Y deve ser um número' })
  @Min(0, { message: 'Coordenada Y deve ser no mínimo 0' })
  y!: number;

  @ApiProperty({
    description: 'Width of the signature box in PDF points',
    example: 200,
    minimum: 50,
    required: false,
    default: 200,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Largura deve ser um número' })
  @Min(50, { message: 'Largura deve ser no mínimo 50' })
  width?: number;

  @ApiProperty({
    description: 'Height of the signature box in PDF points',
    example: 80,
    minimum: 30,
    required: false,
    default: 80,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Altura deve ser um número' })
  @Min(30, { message: 'Altura deve ser no mínimo 30' })
  height?: number;
}

export class SignerDto {
  @ApiProperty({
    description:
      'User ID for organization members (optional for external users)',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID do usuário deve ser um UUID válido' })
  userId?: string;

  @ApiProperty({
    description:
      'Client (customer) of the organization signing as an external signer; signing emails link to the client portal when the client has an active account',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID do cliente deve ser um UUID válido' })
  customerId?: string;

  @ApiProperty({
    description: 'Email of the signer',
    example: 'john@example.com',
  })
  @IsNotEmpty({ message: 'E-mail é obrigatório' })
  @IsEmail({}, { message: 'E-mail deve ser um endereço válido' })
  email!: string;

  @ApiProperty({
    description: 'Name of the signer',
    example: 'John Doe',
  })
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @IsString({ message: 'Nome deve ser uma string' })
  name!: string;

  @ApiProperty({
    description:
      'Whether this is an external user (not an organization member)',
    default: false,
  })
  @IsBoolean({ message: 'isExternal deve ser um booleano' })
  isExternal!: boolean;

  @ApiProperty({
    description: 'Order of signing for sequential flow (0-based)',
    default: 0,
  })
  @IsInt({ message: 'Ordem deve ser um número inteiro' })
  @Min(0, { message: 'Ordem deve ser no mínimo 0' })
  order!: number;

  @ApiProperty({
    description:
      'Optional label for the signer (e.g., "Proprietário", "Inquilino")',
    required: false,
    example: 'Proprietário',
  })
  @IsOptional()
  @IsString({ message: 'Label deve ser uma string' })
  @MaxLength(255, { message: 'Label deve ter no máximo 255 caracteres' })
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
  @ValidateNested({ message: 'Posição da assinatura deve ser válida' })
  @Type(() => SignaturePositionDto)
  signaturePosition?: SignaturePositionDto;
}

export class CreateSignatureRequestDto {
  @ApiProperty({
    description: 'ID of the document version to be signed',
  })
  @IsNotEmpty({ message: 'ID da versão do documento é obrigatório' })
  @IsUUID('4', { message: 'ID da versão do documento deve ser um UUID válido' })
  documentVersionId!: string;

  @ApiProperty({
    description: 'Type of signature flow',
    enum: SignatureFlowType,
    example: SignatureFlowType.PARALLEL,
  })
  @IsNotEmpty({ message: 'Tipo de fluxo de assinatura é obrigatório' })
  @IsEnum(SignatureFlowType, {
    message: 'Tipo de fluxo deve ser um valor válido',
  })
  flowType!: SignatureFlowType;

  @ApiProperty({
    description: 'List of signers',
    type: [SignerDto],
  })
  @IsArray({ message: 'Lista de assinantes deve ser um array' })
  @ValidateNested({ each: true })
  @Type(() => SignerDto)
  signers!: SignerDto[];

  @ApiProperty({
    description: 'Optional message for signers',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Mensagem deve ser uma string' })
  message?: string;

  @ApiProperty({
    description:
      'Password for password-protected PDF documents. Required if the PDF is password-protected.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Senha do PDF deve ser uma string' })
  pdfPassword?: string;

  @ApiProperty({
    description: 'Optional expiration date for the signature request',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Data de expiração deve ser uma string' })
  expiresAt?: string;
}
