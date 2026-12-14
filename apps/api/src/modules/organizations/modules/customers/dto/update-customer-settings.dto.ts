import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class UpdateCustomerSettingsDto {
  @ApiProperty({
    description: 'Criar uma pasta para cada cliente e serviço',
    example: true,
  })
  @IsBoolean({ message: 'validation.customers.clientFoldersEnabledBoolean' })
  clientFoldersEnabled!: boolean;

  @ApiPropertyOptional({
    description: 'Pasta onde as pastas de clientes serão criadas',
    example: '123e4567-e89b-12d3-a456-426614174000',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('4', {
    message: 'validation.customers.clientFoldersParentFolderUuid',
  })
  clientFoldersParentFolderId?: string | null;

  @ApiPropertyOptional({
    description:
      'Ativar o portal do cliente (exige as pastas de clientes ativas)',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.customers.portalEnabledBoolean' })
  portalEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Pastas criadas dentro de cada pasta de cliente',
    example: ['Fiscal', 'Contábil'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'validation.customers.clientFolderTemplateArray' })
  @IsString({
    each: true,
    message: 'validation.customers.folderTemplateEachString',
  })
  clientFolderTemplate?: string[];
}
