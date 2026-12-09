import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UploadCustomerDocumentDto {
  @ApiProperty({ description: 'Nome do documento', example: 'Contrato' })
  @IsString({ message: 'Nome deve ser uma string' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name!: string;

  @ApiPropertyOptional({ description: 'Descrição do documento' })
  @IsOptional()
  @IsString({ message: 'Descrição deve ser uma string' })
  description?: string;

  @ApiProperty({
    description: 'ID do arquivo enviado',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'ID do arquivo deve ser um UUID válido' })
  storageFileId!: string;

  @ApiPropertyOptional({
    description:
      'Contratação de serviço do cliente; o documento vai para a pasta do serviço',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID da contratação deve ser um UUID válido' })
  customerServiceFlowId?: string;

  @ApiPropertyOptional({
    description:
      'Pasta de destino, usada só quando o serviço e o cliente não têm pasta',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID da pasta deve ser um UUID válido' })
  folderId?: string;
}
