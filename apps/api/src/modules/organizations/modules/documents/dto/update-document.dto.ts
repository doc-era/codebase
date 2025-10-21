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
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @ApiProperty({
    description: 'Descrição do documento',
    example: 'Contrato firmado com a empresa XYZ para prestação de serviços',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'IDs dos departamentos que terão acesso ao documento',
    example: ['uuid-1', 'uuid-2'],
    required: false,
    isArray: true,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  departmentIds?: string[];
}
