import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateDocumentTypeDto {
  @ApiProperty({
    description: 'Nome do tipo de documento',
    example: 'Contrato Atualizado',
    maxLength: 255,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;
}
