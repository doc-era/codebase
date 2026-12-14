import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UploadCustomerDocumentDto {
  @ApiProperty({ description: 'Nome do documento', example: 'Contrato' })
  @IsString({ message: 'validation.documents.nameString' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name!: string;

  @ApiPropertyOptional({ description: 'Descrição do documento' })
  @IsOptional()
  @IsString({ message: 'validation.documents.descriptionString' })
  description?: string;

  @ApiProperty({
    description: 'ID do arquivo enviado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'validation.documents.storageFileIdUuid' })
  storageFileId!: string;

  @ApiPropertyOptional({
    description:
      'Contratação de serviço do cliente; o documento vai para a pasta do serviço',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'validation.customers.serviceFlowIdUuid' })
  customerServiceFlowId?: string;

  @ApiPropertyOptional({
    description:
      'Pasta de destino, usada só quando o serviço e o cliente não têm pasta',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'validation.documents.folderUuid' })
  folderId?: string;
}
