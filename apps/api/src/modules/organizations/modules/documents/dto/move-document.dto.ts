import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class MoveDocumentDto {
  @ApiProperty({
    description:
      'ID da pasta de destino. Se não fornecido ou null, move para a raiz',
    example: 'uuid-da-pasta',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', { message: 'ID da pasta de destino deve ser um UUID válido' })
  targetFolderId?: string | null;
}
