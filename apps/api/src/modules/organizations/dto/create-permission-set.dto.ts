import {
  IsString,
  MinLength,
  MaxLength,
  IsArray,
  ArrayMinSize,
} from 'class-validator';

export class CreatePermissionSetDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(255)
  description!: string;

  @IsArray()
  @ArrayMinSize(1)
  permissionIds!: string[];
}
