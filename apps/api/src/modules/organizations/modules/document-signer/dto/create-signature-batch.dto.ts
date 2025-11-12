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
  @IsNotEmpty({ message: 'O ID do documento é obrigatório' })
  @IsUUID('4', { message: 'O ID do documento deve ser um UUID válido' })
  documentId!: string;

  @ApiProperty({
    description: 'ID of the document version to be signed',
  })
  @IsNotEmpty({ message: 'O ID da versão do documento é obrigatório' })
  @IsUUID('4', {
    message: 'O ID da versão do documento deve ser um UUID válido',
  })
  documentVersionId!: string;

  @ApiProperty({
    description:
      'Password for password-protected PDF documents. Required if the PDF is password-protected.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'A senha do PDF deve ser uma string' })
  pdfPassword?: string;
}

export class CreateSignatureBatchDto {
  @ApiProperty({
    description: 'List of documents to include in the batch',
    type: [BatchDocumentDto],
    minLength: 1,
  })
  @IsArray({ message: 'A lista de documentos deve ser um array' })
  @ArrayMinSize(1, {
    message: 'Pelo menos um documento é necessário',
  })
  @ValidateNested({ each: true })
  @Type(() => BatchDocumentDto)
  documents!: BatchDocumentDto[];

  @ApiProperty({
    description: 'Type of signature flow',
    enum: SignatureFlowType,
    example: SignatureFlowType.PARALLEL,
  })
  @IsNotEmpty({ message: 'O tipo de fluxo de assinatura é obrigatório' })
  @IsEnum(SignatureFlowType, {
    message: 'O tipo de fluxo deve ser "parallel" ou "sequential"',
  })
  flowType!: SignatureFlowType;

  @ApiProperty({
    description:
      'List of signers (same signers for all documents, no custom positioning)',
    type: [SignerDto],
  })
  @IsArray({ message: 'A lista de assinantes deve ser um array' })
  @ArrayMinSize(1, {
    message: 'Pelo menos um assinante é necessário',
  })
  @ValidateNested({ each: true })
  @Type(() => SignerDto)
  signers!: SignerDto[];

  @ApiProperty({
    description: 'Optional message for signers',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'A mensagem deve ser uma string' })
  message?: string;

  @ApiProperty({
    description: 'Optional expiration date for the signature requests',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'A data de expiração deve ser uma string' })
  expiresAt?: string;
}
