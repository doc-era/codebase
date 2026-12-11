import { IsString, IsOptional, IsUUID, IsNotEmpty } from 'class-validator';

export class UploadVersionDto {
  @IsNotEmpty({ message: 'validation.documents.storageFileIdRequired' })
  @IsUUID('4', { message: 'validation.documents.storageFileIdUuid' })
  storageFileId!: string;

  @IsOptional()
  @IsString({ message: 'validation.documents.uploadNotesString' })
  uploadNotes?: string;
}
