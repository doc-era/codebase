import { IsString, IsOptional, IsUUID, IsNotEmpty } from 'class-validator';

export class UploadVersionDto {
  @IsNotEmpty({ message: 'ID do arquivo é obrigatório' })
  @IsUUID('4', { message: 'ID do arquivo deve ser um UUID válido' })
  storageFileId!: string;

  @IsOptional()
  @IsString({ message: 'Notas de upload devem ser uma string' })
  uploadNotes?: string;
}
