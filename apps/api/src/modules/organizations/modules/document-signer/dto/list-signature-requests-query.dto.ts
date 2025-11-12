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
    message: 'Status deve ser um valor válido',
  })
  status?: SignatureRequestStatus;

  @ApiProperty({
    description: 'Filter by document ID',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID do documento deve ser um UUID válido' })
  documentId?: string;

  @ApiProperty({
    description: 'Page number',
    default: 1,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Página deve ser um número inteiro' })
  @Min(1, { message: 'Página deve ser no mínimo 1' })
  page?: number = 1;

  @ApiProperty({
    description: 'Number of items per page',
    default: 20,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limite deve ser um número inteiro' })
  @Min(1, { message: 'Limite deve ser no mínimo 1' })
  limit?: number = 20;
}
