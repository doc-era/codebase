import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class MoveFolderDto {
  @ApiProperty({
    description:
      'ID da pasta pai de destino. Se não fornecido ou null, move para a raiz',
    example: 'uuid-da-pasta-pai',
    required: false,
  })
  @IsOptional()
  @IsUUID('4', {
    message: 'ID da pasta pai de destino deve ser um UUID válido',
  })
  targetParentFolderId?: string | null;
}
