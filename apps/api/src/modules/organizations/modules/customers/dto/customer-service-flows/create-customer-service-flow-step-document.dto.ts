import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCustomerServiceFlowStepDocumentDto {
  @ApiProperty({
    description: 'ID do documento do step do fluxo de serviço',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  serviceFlowStepDocumentId!: string;

  @ApiProperty({
    description: 'ID do documento a ser vinculado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  documentId!: string;

  @ApiProperty({
    description: 'ID da versão do documento a ser vinculada',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  versionId!: string;
}

