import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  IsArray,
  IsUUID,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class SearchDocumentsQueryDto {
  @IsString({ message: 'validation.documents.queryString' })
  query!: string;

  @IsOptional()
  @IsUUID('4', { message: 'validation.documents.folderIdUuid' })
  folderId?: string;

  @IsOptional()
  // ?departmentIds=a arrives as a string, ?departmentIds=a&departmentIds=b as an array
  @Transform(({ value }: { value: unknown }) =>
    value === undefined || Array.isArray(value) ? value : [value],
  )
  @IsArray({ message: 'validation.documents.departmentIdsArray' })
  @IsUUID('4', {
    each: true,
    message: 'validation.documents.departmentIdUuid',
  })
  departmentIds?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.pageInt' })
  @Min(1, { message: 'validation.documents.pageMin' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'validation.documents.limitInt' })
  @Min(1, { message: 'validation.documents.limitMin' })
  @Max(100, { message: 'validation.documents.limitMax' })
  limit?: number = 10;
}
