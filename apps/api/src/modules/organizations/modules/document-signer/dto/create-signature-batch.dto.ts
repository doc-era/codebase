import {
  IsNotEmpty,
  IsString,
  IsArray,
  ValidateNested,
  IsEnum,
  IsOptional,
  IsUUID,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { SignatureFlowType } from '../../../../../database/models/signature-request.model';
import { SignerDto } from './create-signature-request.dto';

export class BatchDocumentDto {
  @ApiProperty({
    description: 'ID of the document to include in the batch',
  })
  @IsNotEmpty({ message: 'validation.signing.batchDocumentIdRequired' })
  @IsUUID('4', { message: 'validation.signing.batchDocumentIdUuid' })
  documentId!: string;

  @ApiProperty({
    description: 'ID of the document version to be signed',
  })
  @IsNotEmpty({ message: 'validation.signing.batchVersionIdRequired' })
  @IsUUID('4', {
    message: 'validation.signing.batchVersionIdUuid',
  })
  documentVersionId!: string;

  @ApiProperty({
    description:
      'Password for password-protected PDF documents. Required if the PDF is password-protected.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.batchPdfPasswordString' })
  pdfPassword?: string;
}

export class CreateSignatureBatchDto {
  @ApiProperty({
    description: 'List of documents to include in the batch',
    type: [BatchDocumentDto],
    minLength: 1,
  })
  @IsArray({ message: 'validation.signing.batchDocumentsArray' })
  @ArrayMinSize(1, {
    message: 'validation.signing.batchDocumentsMin',
  })
  @ValidateNested({ each: true })
  @Type(() => BatchDocumentDto)
  documents!: BatchDocumentDto[];

  @ApiProperty({
    description: 'Type of signature flow',
    enum: SignatureFlowType,
    example: SignatureFlowType.PARALLEL,
  })
  @IsNotEmpty({ message: 'validation.signing.batchFlowTypeRequired' })
  @IsEnum(SignatureFlowType, {
    message: 'validation.signing.batchFlowTypeValid',
  })
  flowType!: SignatureFlowType;

  @ApiProperty({
    description:
      'List of signers (same signers for all documents, no custom positioning)',
    type: [SignerDto],
  })
  @IsArray({ message: 'validation.signing.batchSignersArray' })
  @ArrayMinSize(1, {
    message: 'validation.signing.batchSignersMin',
  })
  @ValidateNested({ each: true })
  @Type(() => SignerDto)
  signers!: SignerDto[];

  @ApiProperty({
    description: 'Optional message for signers',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.batchMessageString' })
  message?: string;

  @ApiProperty({
    description: 'Optional expiration date for the signature requests',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.signing.batchExpiresAtString' })
  expiresAt?: string;
}
