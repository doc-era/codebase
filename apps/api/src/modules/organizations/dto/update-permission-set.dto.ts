import {
  IsString,
  MinLength,
  MaxLength,
  IsArray,
  ArrayMinSize,
  IsOptional,
} from 'class-validator';

export class UpdatePermissionSetDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  permissionIds?: string[];
}
