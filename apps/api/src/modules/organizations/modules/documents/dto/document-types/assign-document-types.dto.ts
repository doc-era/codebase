import { IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignDocumentTypesDto {
  @ApiProperty({
    description: 'Lista de IDs dos tipos de documento a serem atribuídos',
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '660e8400-e29b-41d4-a716-446655440001',
    ],
    type: [String],
  })
  @IsArray({ message: 'IDs de tipos de documento deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada ID de tipo de documento deve ser um UUID válido',
  })
  documentTypeIds!: string[];
}
