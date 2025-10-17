import { IsUUID, IsOptional } from 'class-validator';

export class MoveDocumentDto {
  @IsOptional()
  @IsUUID('4', { message: 'ID da pasta deve ser um UUID válido' })
  folderId?: string | null;
}
