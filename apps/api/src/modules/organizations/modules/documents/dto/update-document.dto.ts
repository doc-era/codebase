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
  @IsString({ message: 'Nome deve ser uma string' })
  @MinLength(1, { message: 'Nome deve ter pelo menos 1 caractere' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name?: string;

  @ApiProperty({
    description: 'Descrição do documento',
    example: 'Contrato firmado com a empresa XYZ para prestação de serviços',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Descrição deve ser uma string' })
  description?: string;

  @ApiProperty({
    description: 'IDs dos departamentos que terão acesso ao documento',
    example: ['uuid-1', 'uuid-2'],
    required: false,
    isArray: true,
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'IDs de departamentos deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada ID de departamento deve ser um UUID válido',
  })
  departmentIds?: string[];
}
