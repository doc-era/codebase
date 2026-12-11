import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsArray,
} from 'class-validator';

export class CreateFolderDto {
  @IsString({ message: 'validation.documents.nameString' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'validation.documents.descriptionString' })
  description?: string;

  @IsOptional()
  @IsUUID('4', { message: 'validation.folders.parentFolderUuid' })
  parentFolderId?: string;

  @IsOptional()
  @IsArray({ message: 'validation.documents.departmentsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.departmentUuid',
  })
  departmentIds?: string[];
}
