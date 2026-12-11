import { IsOptional, IsEnum, IsInt, Min, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';

export class ListSignatureRequestsQueryDto {
  @ApiProperty({
    description: 'Filter by status',
    enum: SignatureRequestStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(SignatureRequestStatus, {
    message: 'validation.signing.statusValid',
  })
  status?: SignatureRequestStatus;

  @ApiProperty({
    description: 'Filter by document ID',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'validation.signing.documentIdUuid' })
  documentId?: string;

  @ApiProperty({
    description: 'Page number',
    default: 1,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.signing.listPageInt' })
  @Min(1, { message: 'validation.signing.listPageMin' })
  page?: number = 1;

  @ApiProperty({
    description: 'Number of items per page',
    default: 20,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.signing.listLimitInt' })
  @Min(1, { message: 'validation.signing.listLimitMin' })
  limit?: number = 20;
}
