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
  @IsArray()
  @IsUUID('4', { each: true })
  documentTypeIds!: string[];
}
