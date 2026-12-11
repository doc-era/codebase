import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsArray,
} from 'class-validator';

export class UpdateFolderDto {
  @IsOptional()
  @IsString({ message: 'validation.documents.nameString' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'validation.documents.descriptionString' })
  description?: string;

  @IsOptional()
  @IsArray({ message: 'validation.documents.departmentsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.departmentUuid',
  })
  departmentIds?: string[];
}
