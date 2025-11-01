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
  @IsEnum(SignatureRequestStatus)
  status?: SignatureRequestStatus;

  @ApiProperty({
    description: 'Filter by document ID',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @ApiProperty({
    description: 'Page number',
    default: 1,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    description: 'Number of items per page',
    default: 20,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}

