import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDocumentTypeDto {
  @ApiProperty({
    description: 'Nome do tipo de documento',
    example: 'Contrato',
    maxLength: 255,
  })
  @IsString({ message: 'validation.documents.nameString' })
  @IsNotEmpty({ message: 'validation.documents.nameRequired' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name!: string;
}
