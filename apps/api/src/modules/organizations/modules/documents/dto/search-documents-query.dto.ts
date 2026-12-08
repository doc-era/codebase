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
  @IsString({ message: 'Query deve ser uma string' })
  query!: string;

  @IsOptional()
  @IsUUID('4', { message: 'FolderId deve ser um UUID válido' })
  folderId?: string;

  @IsOptional()
  // ?departmentIds=a arrives as a string, ?departmentIds=a&departmentIds=b as an array
  @Transform(({ value }: { value: unknown }) =>
    value === undefined || Array.isArray(value) ? value : [value],
  )
  @IsArray({ message: 'DepartmentIds deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada departmentId deve ser um UUID válido',
  })
  departmentIds?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page deve ser um número inteiro' })
  @Min(1, { message: 'Page deve ser no mínimo 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit deve ser um número inteiro' })
  @Min(1, { message: 'Limit deve ser no mínimo 1' })
  @Max(100, { message: 'Limit deve ser no máximo 100' })
  limit?: number = 10;
}
