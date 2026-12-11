import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsArray,
  IsUUID,
} from 'class-validator';

export class UpdateDocumentDto {
  @ApiProperty({
    description: 'Nome do documento',
    example: 'Contrato de Prestação de Serviços',
    required: false,
    minLength: 1,
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'validation.documents.nameString' })
  @MinLength(1, { message: 'validation.documents.nameMin' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name?: string;

  @ApiProperty({
    description: 'Descrição do documento',
    example: 'Contrato firmado com a empresa XYZ para prestação de serviços',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.documents.descriptionString' })
  description?: string;

  @ApiProperty({
    description: 'IDs dos departamentos que terão acesso ao documento',
    example: ['uuid-1', 'uuid-2'],
    required: false,
    isArray: true,
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'validation.documents.departmentIdsListArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.departmentIdItemUuid',
  })
  departmentIds?: string[];
}
