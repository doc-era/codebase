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
  @IsBoolean({ message: 'clientFoldersEnabled deve ser verdadeiro ou falso' })
  clientFoldersEnabled!: boolean;

  @ApiPropertyOptional({
    description: 'Pasta onde as pastas de clientes serão criadas',
    example: '123e4567-e89b-12d3-a456-426614174000',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('4', {
    message: 'clientFoldersParentFolderId deve ser um UUID válido',
  })
  clientFoldersParentFolderId?: string | null;

  @ApiPropertyOptional({
    description:
      'Ativar o portal do cliente (exige as pastas de clientes ativas)',
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'portalEnabled deve ser verdadeiro ou falso' })
  portalEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Pastas criadas dentro de cada pasta de cliente',
    example: ['Fiscal', 'Contábil'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'clientFolderTemplate deve ser uma lista' })
  @IsString({ each: true, message: 'Cada pasta deve ser um texto' })
  clientFolderTemplate?: string[];
}
