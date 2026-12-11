import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsArray,
  ValidateNested,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

class DocumentDateInput {
  @IsString({ message: 'validation.documents.dateLabelString' })
  @MaxLength(255, { message: 'validation.documents.dateLabelMax' })
  label!: string;

  @IsDateString({}, { message: 'validation.documents.dateIso' })
  date!: string;
}

export class CreateDocumentDto {
  @IsString({ message: 'validation.documents.nameString' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'validation.documents.descriptionString' })
  description?: string;

  @IsOptional()
  @IsUUID('4', { message: 'validation.documents.folderUuid' })
  folderId?: string;

  @IsOptional()
  @IsArray({ message: 'validation.documents.departmentsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.departmentUuid',
  })
  departmentIds?: string[];

  @IsOptional()
  @IsUUID('4', { message: 'validation.documents.storageFileIdUuid' })
  storageFileId?: string;

  @IsOptional()
  @IsArray({ message: 'validation.documents.datesArray' })
  @ValidateNested({ each: true })
  @Type(() => DocumentDateInput)
  dates?: DocumentDateInput[];

  @IsOptional()
  @IsArray({ message: 'validation.documents.documentTypesArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.documentTypeUuid',
  })
  documentTypeIds?: string[];
}
