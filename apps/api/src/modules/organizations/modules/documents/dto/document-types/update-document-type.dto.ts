import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateDocumentTypeDto {
  @ApiProperty({
    description: 'Nome do tipo de documento',
    example: 'Contrato Atualizado',
    maxLength: 255,
    required: false,
  })
  @IsString({ message: 'Nome deve ser uma string' })
  @IsOptional()
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name?: string;
}
